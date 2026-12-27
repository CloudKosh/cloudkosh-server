/* eslint-disable no-console */
import { RegisterSingleton } from "@entity-access/entity-access/dist/di/di.js";
import pg from "pg";
import sleep from "../../../common/sleep.js";
import { nextTick } from "node:process";
import { globalEnv } from "../../../globalEnv.js";
import FileLock from "@entity-access/server-pages/dist/core/FileLock.js";

export type messageTypes = string;

export interface PgEventMessage<T = any> {
    message: messageTypes;
    payload: T;
}

@RegisterSingleton
export default class PgEvents {

    private _client: Promise<pg.Client | undefined> | null = null;
    private _running: Promise<void> | null = null;

    private handlers: Map<string, { original: messageTypes; handler: (message: messageTypes, payload: any) => any }[]> = new Map();

    private ac?: AbortController;
    private currentSignal?: AbortSignal;

    private get client() {
        return this._client ??= (async () => {
            try {
                const c = new pg.Client({
                    ...globalEnv.db,
                    keepAlive: true,
                    keepAliveInitialDelayMillis: 30 * 1000
                });

                c.on("error", (err) => {
                    console.error(err);
                    c.end().catch(console.error);
                    this._client = null;
                });

                c.on("end", () => {
                    this._client = null;
                });

                c.on("notification", ({ channel, payload }) => {
                    try {
                        const parsed = payload ? JSON.parse(payload) : null;
                        const fx = this.handlers.get(channel);
                        if (fx) {
                            for (const { original, handler } of [...fx]) {
                                try {
                                    const p = handler(original, parsed);
                                    if (p?.catch) {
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

                // Re-subscribe all active channels on initial connect or reconnect
                for (const id of this.handlers.keys()) {
                    await c.query(`LISTEN "${id}";`);
                }

                return c;
            } catch (error) {
                console.error(error);
                this._client = null;
                return undefined;
            }
        })();
    }

    async emit(message: messageTypes, payload: any) {
        try {
            let lastError: unknown = null;
            for (let i = 0; i < 10; i++) {
                using _fx = await FileLock.lock(`pg-events-msg${message}`);

                const id = ("social_" + message.replace(/[^a-zA-Z0-9]/g, "_")).slice(0, 63);
                const c = new pg.Client(globalEnv.db);
                try {
                    await c.connect();
                    await c.query("select pg_notify($1,$2)", [id, JSON.stringify(payload ?? null)]);
                    lastError = null;
                    break;
                } catch (e) {
                    lastError = e;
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

    async listen(message: messageTypes, fx: (msg: messageTypes, payload: any) => any): Promise<AsyncDisposable> {
        const id = ("social_" + message.replace(/[^a-zA-Z0-9]/g, "_")).slice(0, 63);
        const entry = { original: message, handler: fx };

        let list = this.handlers.get(id);
        const isFirst = !list;
        if (!list) {
            list = [];
            this.handlers.set(id, list);
        }
        list.push(entry);

        if (isFirst) {
            const c = await this.client;
            if (c && this.handlers.has(id)) {
                await c.query(`LISTEN "${id}";`);
            }
            nextTick(() => this.keepAlive().catch(console.error));
        }

        return {
            [Symbol.asyncDispose]: async () => {
                const current = this.handlers.get(id);
                if (!current) return;

                const idx = current.indexOf(entry);
                if (idx !== -1) current.splice(idx, 1);

                if (current.length === 0) {
                    this.handlers.delete(id);
                    const c = await this._client;
                    if (c && !this.handlers.has(id)) {
                        await c.query(`UNLISTEN "${id}";`).catch(console.error);
                    }
                }
            }
        };
    }

    listenIterable<T = any>(
        message: messageTypes,
        { highWaterMark = 1000, dropOnOverflow = false } = {}
    ): AsyncIterableIterator<PgEventMessage<T>> {
        const queue: PgEventMessage<T>[] = [];
        let pullResolve: ((result: IteratorResult<PgEventMessage<T>>) => void) | null = null;
        let pullReject: ((err: Error) => void) | null = null;
        let closed = false;
        let error: Error | null = null;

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

        subscriptionPromise.catch((err) => {
            error = err instanceof Error ? err : new Error(String(err));
            cleanup().catch(console.error);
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

        const iterator: AsyncIterableIterator<PgEventMessage<T>> = {
            async next() {
                // Ensure LISTEN query has completed before waiting on the first pull
                await subscriptionPromise;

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

    private keepAlive() {
        const a = this.ac;
        this.currentSignal = (this.ac = new AbortController()).signal;
        a?.abort();

        return this._running ??= (async () => {
            while (this.handlers.size > 0) {
                try {
                    const c = await this.client;
                    if (c) {
                        await c.query("SELECT 1;");
                    } else {
                        await sleep(3000, this.currentSignal);
                        continue;
                    }
                } catch (error) {
                    console.error(error);
                }
                await sleep(15000, this.currentSignal);
            }
            this._running = null;
        })();
    }
}
