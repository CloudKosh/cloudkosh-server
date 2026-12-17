import Inject, { RegisterSingleton } from "@entity-access/entity-access/dist/di/di.js";
import EncryptionService from "../encryption/EncryptionService.js";
import { S3Client } from "@aws-sdk/client-s3";
import S3StorageClient from "./S3StorageClient.js";
import type StorageClient from "./StorageClient.js";
import EntityAccessError from "@entity-access/entity-access/dist/common/EntityAccessError.js";
import AzureBlobStorageClient from "./AzureBlobStorageClient.js";
import DiskStorageClient from "./DiskStorageClient.js";
import ScpStorageClient from "./ScpStorageClient.js";

export interface IRemoteStorage {
    sourceType?: "s3" | "azure-blobs" | "azure-blob" | "cloud-kosh-bucket" | "cloud-kosh-ns" | "disk" | "scp";
    type?: "s3" | "azure-blobs" | "azure-blob" | "cloud-kosh-bucket" | "cloud-kosh-ns" | "disk" | "scp";
    accessKeyID?: string;
    encryptedSecretAccessKey?: string;
    encryptedConnectionString?: string;
    container?: string;
    folder?: string;
    region?: string;
    endpoint?: string;
    bucket?: string;

    host?: string;
    port?: number;
    username?: string;
    encryptedPassword?: string;
    encryptedPrivateKey?: string;
}

@RegisterSingleton
export default class StorageClientService {

    @Inject es: EncryptionService;

    create({
        sourceType = "s3",
        type = sourceType,
        accessKeyID,
        encryptedSecretAccessKey,
        encryptedConnectionString = void 0,
        container= void 0,
        folder = void 0,
        region,
        endpoint,
        bucket,
        host = void 0,
        port = void 0,
        username = void 0,
        encryptedPassword = void 0,
        encryptedPrivateKey = void 0,
    }: IRemoteStorage) {

        switch(type) {
        
            case "s3":

                const secretAccessKey = this.es.general.decrypt(encryptedSecretAccessKey);

                // set default here...
                region ??= "us-east-1";

                const client = new S3Client({
                    endpoint,
                    region,
                    credentials: {
                        accessKeyId: accessKeyID,
                        secretAccessKey
                    }
                });
                return new S3StorageClient(client, bucket, folder) as StorageClient;
            
            case "azure-blob":
            case "azure-blobs":

                const connectionString = this.es.general.decrypt(encryptedConnectionString);
                return new AzureBlobStorageClient(connectionString, container ?? bucket, folder);

            case "disk":
                return new DiskStorageClient(bucket, folder);
            case "scp":
                return new ScpStorageClient({
                    host,
                    password: encryptedPassword ? this.es.general.decrypt(encryptedPassword) : void 0,
                    privateKey: encryptedPrivateKey ? this.es.general.decrypt(encryptedPrivateKey) : void 0, 
                    username,
                    port
                }, folder);

        }

        throw new EntityAccessError("Invalid source type");
        

    }

}