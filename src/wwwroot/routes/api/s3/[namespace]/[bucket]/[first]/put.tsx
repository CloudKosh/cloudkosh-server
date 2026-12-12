import Inject from "@entity-access/entity-access/dist/di/di.js";
import BucketObjectPage from "../../../../../../../server/services/end-point/BucketObjectPage.js";
import { StatusResult } from "@entity-access/server-pages/dist/Content.js";
import BucketFileService from "../../../../../../../server/services/files/BucketFileService.js";
import { Query } from "@entity-access/server-pages/dist/core/Query.js";
import DateTime from "@entity-access/entity-access/dist/types/DateTime.js";

export default class extends BucketObjectPage {

    @Inject bfs?: BucketFileService;

    @Query.asNumber("partNumber")
    partNumber;

    @Query("uploadId")
    uploadId;

    async invokeObjectAsync() {

        const {
            resolvedBucket: bucket,
            uploadedFile
        } = this;

        let path = this.objectPath;

        let deleteAfter = void 0;

        if(this.uploadId) {

            if(!this.partNumber) {
                return this.s3ErrorContent(414, "PartNumber is missing");
            }

            // check if uploadId exists...
            const exists = await this.db.bucketFiles.withKeys({ bucketID: bucket.bucketID, path: this.uploadId }).select();
            if(!exists) {
                return this.s3ErrorContent(414, "Invalid UploadId");
            }

            // hash is safe it will not be used by the clients...
            path = this.uploadId + "#" + this.partNumber;

            deleteAfter = DateTime.now.addDays(2);
        }

        const bucketFile = await this.bfs.saveFile({
            bucket,
            path,
            contentType: this.headers["content-type"] ?? "application/octet-stream",
            files: [ uploadedFile ],
        })

        if(deleteAfter) {
            await this.db.bucketFiles.withKeys({ bucketFileID: bucketFile.bucketFileID})
                .update({ deleteAfter });
        }

        return new StatusResult(200, {
            etag: bucketFile.etag,
        });
    }
}
