import { LocalFile } from "@entity-access/server-pages/dist/core/LocalFile.js";
import StorageClient, { IObjectList } from "./StorageClient.js";
import { DeleteObjectCommand, GetObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { Readable } from "stream";

export default class S3StorageClient extends StorageClient {

    constructor(
        private readonly client: S3Client,
        private readonly bucket: string,
        root: string = void 0
    ) {
        super(root);
    }

    async write(Key: string, file: LocalFile) {

        // we should use bulk upload for larger files...

        await this.client.send(new PutObjectCommand({
            Bucket: this.bucket,
            Key,
            Body: file.openReadStream()
        }));    
    }

    async read(Key: string, file: LocalFile) {        
        const r = await this.client.send(new GetObjectCommand({
            Bucket: this.bucket,
            Key
        }));

        if(r.ContentType) {
            // @ts-expect-error readonly
            file.contentType = r.ContentType;
        }

        await file.writeAll(r.Body as Readable);
    }

    async deleteObject(Key: string) {
        await this.client.send(new DeleteObjectCommand({
            Bucket: this.bucket,
            Key
        }))
    }

    async listObjects(Prefix, next, MaxKeys = 1000): Promise<IObjectList> {

        if(!Prefix) {
            Prefix = void 0;
        }

        console.log(JSON.stringify({
            action: "listObjects",
            bucket: this.bucket,
            Prefix,
            next
        }))

        const r = await this.client.send(new ListObjectsV2Command({
            Bucket: this.bucket,
            Prefix,
            MaxKeys,
            ContinuationToken: next
        }));

        next = r.NextContinuationToken;

        return {
            objects: r.Contents.map((x) => ({
                path: x.Key,
                size: x.Size
            })),
            next
        }

    }

}