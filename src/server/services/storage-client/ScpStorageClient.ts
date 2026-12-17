import { LocalFile } from "@entity-access/server-pages/dist/core/LocalFile.js";
import StorageClient, { IObjectList } from "./StorageClient.js";
import EntityAccessError from "@entity-access/entity-access/dist/common/EntityAccessError.js";
import ObjectPool, { NamedObjectPool } from "@entity-access/entity-access/dist/common/ObjectPool.js";
import Client from "ssh2-sftp-client";
import { dirname } from "node:path";

const scpPool = new NamedObjectPool<Client>((name) => new ObjectPool<Client>({
    maxSize: 4,
    maxWait: 30000,
    async asyncFactory() {
        const { host, username, password, port } = JSON.parse(name);
        const client = new Client();
        await client.connect({ host, username, password, port })
        return client;
    },
    destroy(item) {
        return item.end();
    },
    subscribeForRemoval(po, clear) {
        po.on("error", clear);
        po.on("end", clear);
    },
}) as any);

const chunkSize = 32*1024;
export default class ScpStorageClient extends StorageClient {

    private name: string;

    constructor(
        private readonly config: { port?: number, host: string, username: string, password:string },
        root
    ) {
        config.port ??= 22;
        super(root);
        this.name = JSON.stringify(this.config);
    }

    protected async write(path: string, file: LocalFile) {
        if(!file.exists){
            throw new EntityAccessError(`Source file ${file.path} does not exist`)
        }
        await using client = await scpPool.acquire(this.name);

        const parent = dirname(path);

        const exists = await client.exists(parent);
        if(!exists) {
            await client.mkdir(parent, true);
        }

        await client.fastPut(file.path, path, { concurrency: 2, chunkSize });
    }

    protected async read(path: string, file: LocalFile) {
        await using client = await scpPool.acquire(this.name);
        await client.fastGet(path, file.path,  { concurrency: 2, chunkSize });
    }

    protected async deleteObject(path: string) {
        await using client = await scpPool.acquire(this.name);
        await client.delete(path, true);
    }

    protected listObjects(prefix: string, nextToken: string): Promise<IObjectList> {
        throw new Error("Method not implemented.");
    }

}