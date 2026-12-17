import { LocalFile } from "@entity-access/server-pages/dist/core/LocalFile.js";
import StorageClient, { IObjectList } from "./StorageClient.js";
import EntityAccessError from "@entity-access/entity-access/dist/common/EntityAccessError.js";
import ObjectPool, { NamedObjectPool } from "@entity-access/entity-access/dist/common/ObjectPool.js";
import { ScpUpload } from "./scp/ScpUpload.js";
import { newID } from "../../../common/newID.js";
import { unlink, writeFile } from "node:fs/promises";

const scpPool = new NamedObjectPool<ScpUpload>((name) => new ObjectPool<ScpUpload>({
    maxSize: 4,
    maxWait: 30000,
    async asyncFactory() {
        const { host, username, password, port, privateKey } = JSON.parse(name);
        let privateKeyPath = void 0;
        if(privateKey) {
            privateKeyPath = "/tmp/" + newID() + ".key";
            await writeFile(privateKeyPath, privateKey
                .replace(/\\n/g, '\n')   // Convert literal "\n" into real newlines
                .replace(/\r\n/g, '\n')  // Convert Windows CRLF to Unix LF
                .trim() + '\n'
            , {
                encoding: 'utf8',
                mode: 0o600,
            });
        }
        const client = new ScpUpload({
            host,
            username,
            password,
            port,
            privateKeyPath
        });
        client[Symbol.asyncDispose] = () => privateKeyPath ? unlink(privateKeyPath) : void 0;
        await client.connect();
        return client;
    },
    async destroy(item) {
        await item[Symbol.asyncDispose]();
    },
    subscribeForRemoval(po, clear) {
        // po.on("error", clear);
        // po.on("end", clear);
    },
}) as any);

export default class ScpStorageClient extends StorageClient {

    private name: string;

    constructor(
        private readonly config: { port?: number, host: string, username: string, password:string, privateKey: string },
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

        await client.upload(file.path, path);
    }

    protected async read(path: string, file: LocalFile) {
        await using client = await scpPool.acquire(this.name);
        await client.download(path, file.path);
    }

    protected async deleteObject(path: string) {
        await using client = await scpPool.acquire(this.name);
        await client.delete(path, true);
    }

    protected listObjects(prefix: string, nextToken: string): Promise<IObjectList> {
        throw new Error("Method not implemented.");
    }

}