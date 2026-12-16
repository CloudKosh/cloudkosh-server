import { LocalFile } from "@entity-access/server-pages/dist/core/LocalFile.js";
import StorageClient, { IObjectList } from "./StorageClient.js";
import EntityAccessError from "@entity-access/entity-access/dist/common/EntityAccessError.js";
import ObjectPool, { NamedObjectPool } from "@entity-access/entity-access/dist/common/ObjectPool.js";
import Client from "ssh2-sftp-client";

const scpPool = new NamedObjectPool<Client>((name) => new ObjectPool<Client>({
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
        await client.fastPut(file.path, `/home/${this.config.username}/${path}`)
    }

    protected async read(path: string, file: LocalFile) {
        await using client = await scpPool.acquire(this.name);
        await client.fastGet(`/home/${this.config.username}/${path}`, file.path);
    }

    protected async deleteObject(path: string) {
        await using client = await scpPool.acquire(this.name);
        await client.delete(`/home/${this.config.username}/${path}`, true);
    }

    protected listObjects(prefix: string, nextToken: string): Promise<IObjectList> {
        throw new Error("Method not implemented.");
    }

}