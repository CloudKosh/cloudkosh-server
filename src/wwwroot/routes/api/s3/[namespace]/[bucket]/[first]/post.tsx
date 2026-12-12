import { Query } from "@entity-access/server-pages/dist/core/Query.js";
import BucketObjectPage from "../../../../../../../server/services/end-point/BucketObjectPage.js";
import { randomUUID } from "node:crypto";
import DateTime from "@entity-access/entity-access/dist/types/DateTime.js";
import { buffer } from "node:stream/consumers";
import { s3xmlParse } from "../../../../../../../server/extensions/s3/s3xml.js";
import Inject from "@entity-access/entity-access/dist/di/di.js";
import BucketFileService from "../../../../../../../server/services/files/BucketFileService.js";

export default class extends BucketObjectPage {

    @Query("uploads")
    uploads

    @Query("uploadId")
    uploadId

    @Inject bfs: BucketFileService;

    async invokeObjectAsync() {

        if(this.uploadId) {
            // read body...
            const data = await buffer(this.request);
            const text = data.toString("utf-8");


            const xml = s3xmlParse(text);
            const keys = [];
            for(const { PartNumber } of xml.CompleteMultipartUpload.Part) {
                keys.push(`${this.uploadId}#${PartNumber}`);
            }

            console.log(JSON.stringify({
                path: this.key,
                keys                
            }));

            const bf = await this.bfs.saveFile({
                bucket: this.resolvedBucket,
                path: this.key,
                keys
            });

            return this.s3Result("CompleteMultipartUploadResult", {
                Bucket: this.bucket,
                Key: this.key,
                ETag: bf.etag
            });
        }


        if(this.uploads !== "") {
            return this.s3ErrorContent(421, "UnknownCommand");
        }


        const dateCreated = DateTime.now; 
        // create a new temporary bucket file with 48 hours expiry ...
        const path = `${Date.now().toString(36)}-${randomUUID()}-${randomUUID()}-${randomUUID()}`;
        await this.db.bucketFiles.statements.insert({
            path,
            bucketID: this.resolvedBucket.bucketID,
            size: 0,
            contentType:"upload-id",
            dateCreated,
            dateUpdated: dateCreated,
            deleteAfter: dateCreated.addDays(2)
        })

        return this.s3Result("InitiateMultipartUploadResult", {
            Bucket: this.bucket,
            Key: this.key,
            UploadId: path
        });
    }

}