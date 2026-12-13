import { Query } from "@entity-access/server-pages/dist/core/Query.js";
import BucketObjectPage from "../../../../../../../server/services/end-point/BucketObjectPage.js";
import { randomUUID } from "node:crypto";
import DateTime from "@entity-access/entity-access/dist/types/DateTime.js";
import { s3xmlParse } from "../../../../../../../server/extensions/s3/s3xml.js";
import Inject from "@entity-access/entity-access/dist/di/di.js";
import BucketFileService from "../../../../../../../server/services/files/BucketFileService.js";
import DiskCacheService from "../../../../../../../server/services/cache/DiskCacheService.js";
import { LocalFile } from "@entity-access/server-pages/dist/core/LocalFile.js";
import Sql from "@entity-access/entity-access/dist/sql/Sql.js";
import EntityAccessError from "@entity-access/entity-access/dist/common/EntityAccessError.js";

export default class extends BucketObjectPage {

    @Query("uploads")
    uploads

    @Query("uploadId")
    uploadId

    @Inject bfs: BucketFileService;

    @Inject diskCache: DiskCacheService;

    async invokeObjectAsync() {

        if(this.uploadId) {
            // read body...

            const bucketID = this.resolvedBucket.bucketID;
            const text = await this.uploadedFile.readAsText();
            const xml = s3xmlParse(text);

            let files = [] as LocalFile[];
            const toDelete = [this.uploadId];

            if(!xml.CompleteMultipartUpload) {
                this.logRequest();
                console.log(text);
            } 

            for(const { PartNumber } of xml.CompleteMultipartUpload.Part) {
                const path = this.uploadId + "#" + PartNumber;
                const bf = await this.db.bucketFiles.withKeys({
                    bucketID,
                    path
                }).select();
                if(!bf) {
                    throw new EntityAccessError(`PartNumber ${PartNumber} not found for ${this.uploadId}`)
                }
                toDelete.push(path);
                files.push(await this.bfs.downloadFile(bf));
            }

            const bf = await this.bfs.saveFile({
                bucket: this.resolvedBucket,
                path: this.key,
                files
            });

            await this.db.bucketFiles
                .where({ bucketID, toDelete }, (x, p) =>
                    x.bucketID === p.bucketID
                    && Sql.in(x.path, p.toDelete)
                )
                .update(() => ({
                    deleteAfter: Sql.date.now()
                }))

            return this.s3Result("CompleteMultipartUploadResult", {
                Bucket: this.bucket,
                Key: this.key,
                ETag: bf.etag
            }, 200, true);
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