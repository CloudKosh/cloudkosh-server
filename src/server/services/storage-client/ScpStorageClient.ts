import { LocalFile } from "@entity-access/server-pages/dist/core/LocalFile.js";
import StorageClient, { IObjectList } from "./StorageClient.js";
import { dirname, join } from "node:path";
import { copyFile, mkdir, unlink } from "node:fs/promises";
import EntityAccessError from "@entity-access/entity-access/dist/common/EntityAccessError.js";
import { spawnPromise } from "../../../common/spawnPromise.js";

import Client from "ssh2-sftp-client";
export default class ScpStorageClient extends StorageClient {

    constructor(
        private readonly config: { port?: number, host: string, username: string, password:string },
        root
    ) {
        config.port ??= 22;
        super(root);
    }

    protected async write(path: string, file: LocalFile) {
        if(!file.exists){
            throw new EntityAccessError(`Source file ${file.path} does not exist`)
        }

        const client = new Client("scp-client");
        try {
            await client.connect(this.config);
            await client.fastPut(file.path, `/home/${this.config.username}/${path}`)
        } finally {
            await client.end();
        }
    }

    protected async read(path: string, file: LocalFile) {
        const client = new Client("scp-client");
        try {
            await client.connect(this.config);
            await client.fastGet(`/home/${this.config.username}/${path}`, file.path);
        } finally {
            await client.end();
        }
    }

    protected async deleteObject(path: string) {
        const client = new Client("scp-client");
        try {
            await client.connect(this.config);
            await client.delete(`/home/${this.config.username}/${path}`, true);
        } finally {
            await client.end();
        }
    }

    protected listObjects(prefix: string, nextToken: string): Promise<IObjectList> {
        throw new Error("Method not implemented.");
    }

}