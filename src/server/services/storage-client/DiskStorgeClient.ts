import { LocalFile } from "@entity-access/server-pages/dist/core/LocalFile.js";
import StorageClient, { IObjectList } from "./StorageClient.js";
import { dirname, join } from "node:path";
import { copyFile, mkdir, unlink } from "node:fs/promises";

export default class DiskStorageClient extends StorageClient {

    constructor(private readonly folder: string, root) {
        super(root);
    }

    protected async write(path: string, file: LocalFile) {
        const filePath = join(this.folder, path);
        const folder = dirname(filePath);
        await mkdir(folder, { recursive: true });
        await copyFile(file.path, filePath);
    }
    protected async read(path: string, file: LocalFile) {
        const filePath = join(this.folder, path);
        await copyFile(filePath, file.path);
    }

    protected async deleteObject(path: string) {
        const filePath = join(this.folder, path);
        await unlink(filePath);
    }

    protected listObjects(prefix: string, nextToken: string): Promise<IObjectList> {
        throw new Error("Method not implemented.");
    }

}