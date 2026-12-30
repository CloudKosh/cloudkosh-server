/* eslint-disable no-console */
import { RegisterSingleton } from "@entity-access/entity-access/dist/di/di.js";
import pg from "pg";
import { globalEnv } from "../../../globalEnv.js";
import FileLock from "@entity-access/server-pages/dist/core/FileLock.js";
import { BaseConnection } from "@entity-access/entity-access/dist/drivers/base/BaseDriver.js";

export type messageTypes = string;

interface IHandlerType {
    original: messageTypes;
    listening: boolean;
    handler: (message: messageTypes, payload) => any;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
    if (signal?.aborted) return Promise.resolve();
    return new Promise<void>((resolve) => {
        const onAbort = () => {
            clearTimeout(id);
            resolve();
        };
        const id = setTimeout(() => {
            signal?.removeEventListener("abort", onAbort);
            resolve();
        }, ms);
        signal?.addEventListener("abort", onAbort, { once: true });
    });
}
@RegisterSingleton
export default class PgEvents {


    private _client: Promise<pg.Client>;

    private handlers: Map<string,Set<IHandlerType>> = new Map();
    private added = new Set<string>();

    private updatedController = new AbortController();

    constructor() {
        setTimeout(() => this.keepAlive().catch(console.error), 10);
    }

    async keepAlive() {
        for(;;) {
            try {

                const c = await this.client;
                for(const id of this.handlers.keys()) {
                    if(this.added.has(id)) {
                        continue;
                    }
                    await c.query(`LISTEN "${id}"`);
                    this.added.add(id);
                    // console.log(`LISTENING FOR ${id}`);
                }

                const { signal } = this.updatedController;

                while(!signal.aborted) {
                    await sleep(15000, signal);
                    await c.query("SELECT 1");
                }

                continue;

            } catch (error) {
                console.error(error);
            }
            await sleep(15000);
        }
    }

    private get client() {
        return this._client ??= (async () => {
            try {
                const c = new pg.Client({
                    ... globalEnv.db,
                    keepAlive: true,
                    keepAliveInitialDelayMillis: 30*1000
                });
                c.on("error", () => {
                    try {
                        c.end().catch(console.error);
                    } catch (error) {
                        console.error(error);
                    }
                    this._client = null;
                    this.reset();
                });
                c.on("end", () => {
                    this._client = null;
                    this.reset();
                });
                c.on("notification", async ({ channel, payload}) => {
                    try {
                        // console.log(`Notification received ${channel}`);
                        payload = JSON.parse(payload);
                        const fx = this.handlers.get(channel);
                        if (fx) {
                            for (const { original, handler } of fx) {
                                try {
                                    const p = handler(original as any, payload);
                                    if (p?.then) {
                                        p.catch(console.error);
                                    }
                                } catch (e) {
                                    console.error(e);
                                }
                            }
                        }
                    } catch (error) {
                        console.error(error);
                    }
                });
                await c.connect();
                this.reset();
                return c;
            } catch (error) {
                this._client = null;
                this.reset();
                console.error(error);
            }
        })();
    }

    private reset() {
        this.added.clear();
        this.updatedController?.abort();
        this.updatedController = new AbortController();
    }

    async emitOn(db: BaseConnection, message: messageTypes, payload) {
        const id = message;
        // console.log(`Emit ${id}`);
        await db.executeQuery({
            text: "select pg_notify($1,$2)",
            values: [ id, JSON.stringify(payload || null)]
        });
    }

    async emit(message: messageTypes, payload) {
        /**
         * Improve sending messages by queueing
         */
        try {
            let lastError = null;
            for(let i=0;i<10;i++) {

                const id = message;

                // locking queue messages
                using _fx = await FileLock.lock(`pg-events-msg-${id}`);

                const c = new pg.Client(globalEnv.db);
                try {
                    await c.connect();
                    await c.query("select pg_notify($1,$2)", [ id, JSON.stringify(payload || null)]);
                    break;
                } catch (e) {
                    lastError = e;
                    continue;
                } finally {
                    await c.end();
                }
            }
            if (lastError) {
                console.error(lastError);
            }
        } catch (error) {
            console.error(error);
        }
    }

    listenIterable<T = any>(
        message: messageTypes,
        { highWaterMark = 1000, dropOnOverflow = false, signal = void 0 as AbortSignal } = {}
    ): AsyncIterableIterator<{ message: messageTypes; payload: T }> {
        const queue: { message: messageTypes; payload: T }[] = [];
        let pullResolve: ((result: IteratorResult<{ message: messageTypes; payload: T }>) => void) | null = null;
        let pullReject: ((err: Error) => void) | null = null;
        let closed = false;
        let error: Error | null = null;

        signal?.addEventListener("abort", () => pullReject?.(new Error("aborted")));

        const subscriptionPromise = this.listen(message, (msg, payload) => {
            if (closed) return;

            if (pullResolve) {
                const resolve = pullResolve;
                pullResolve = null;
                pullReject = null;
                resolve({ value: { message: msg, payload }, done: false });
                return;
            }

            if (queue.length >= highWaterMark) {
                if (!dropOnOverflow) {
                    error = new Error(`PgEvents buffer overflow on channel: ${message}`);
                    cleanup().catch(console.error);
                }
                return;
            }

            queue.push({ message: msg, payload });
        });

        const cleanup = async () => {
            if (closed) return;
            closed = true;

            if (pullResolve) {
                const resolve = pullResolve;
                const reject = pullReject;
                pullResolve = null;
                pullReject = null;

                if (error && reject) {
                    reject(error);
                } else {
                    resolve({ value: undefined as any, done: true });
                }
            }

            const sub = await subscriptionPromise.catch(() => null);
            await sub?.[Symbol.asyncDispose]();
        };

        const iterator: AsyncIterableIterator<{ message: messageTypes; payload: T }> = {
            async next() {
                if (queue.length > 0) {
                    return { value: queue.shift()!, done: false };
                }
                if (error) {
                    const err = error;
                    error = null;
                    throw err;
                }
                if (closed) {
                    return { value: undefined as any, done: true };
                }
                return new Promise((resolve, reject) => {
                    pullResolve = resolve;
                    pullReject = reject;
                });
            },

            async return() {
                await cleanup();
                return { value: undefined as any, done: true };
            },

            [Symbol.asyncIterator]() {
                return iterator;
            }
        };

        return iterator;
    }


    async listen(message: messageTypes, fx: (msg: messageTypes, payload: any) => any): Promise<AsyncDisposable> {

        const id = message;
        let handlers = this.handlers.get(id);
        if(!handlers) {
            handlers = new Set();
            this.handlers.set(id, handlers);
            this.updatedController.abort();
            this.updatedController = new AbortController();
        }
        const handler = { original: message, listening: false, handler: fx };
        handlers.add(handler);
        // client.query(`LISTEN ${id}`).catch(console.error);
        // console.log(`Listening for ${message} as ${id} on pg`);
        return {
            [Symbol.asyncDispose]: async () => {
                try {
                    handlers.delete(handler);
                    if(handlers.size === 0) {
                        this.handlers.delete(id);
                        this.added.delete(id);

                        // unlisten..
                        const c = this._client;
                        if(c) {
                            const c1 = await c;
                            if(!this.handlers.has(id)) {
                                await c1?.query(`UNLISTEN "${id}"`);
                            }
                        }
                    }
                } catch (error) {
                    console.warn(error);
                }
            }
        };
    }


}