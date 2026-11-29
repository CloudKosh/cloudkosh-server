import { LocalFile } from "@entity-access/server-pages/dist/core/LocalFile.js";
import StorageClient, { IObjectList } from "./StorageClient.js";

export default class DiskStorageClient extends StorageClient {

    protected write(path: string, file: LocalFile): Promise<void> {
        throw new Error("Method not implemented.");
    }
    protected read(path: string, file: LocalFile): Promise<void> {
        throw new Error("Method not implemented.");
    }
    protected deleteObject(path: string): Promise<void> {
        throw new Error("Method not implemented.");
    }
    protected listObjects(prefix: string, nextToken: string): Promise<IObjectList> {
        throw new Error("Method not implemented.");
    }

}