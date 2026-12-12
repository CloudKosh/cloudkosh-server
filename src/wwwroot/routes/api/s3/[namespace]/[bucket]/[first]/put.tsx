import Inject from "@entity-access/entity-access/dist/di/di.js";
import BucketObjectPage from "../../../../../../../server/services/end-point/BucketObjectPage.js";
import { StatusResult } from "@entity-access/server-pages/dist/Content.js";
import BucketFileService from "../../../../../../../server/services/files/BucketFileService.js";
import { Query } from "@entity-access/server-pages/dist/core/Query.js";

export default class extends BucketObjectPage {

    @Inject bfs?: BucketFileService;

    @Query.asNumber("partNumber")
    partNumber;

    @Query("uploadId")
    uploadId;

    async invokeObjectAsync() {


        if(this.uploadId) {

            if(!this.partNumber) {
                return this.s3ErrorContent(414, "PartNumber is missing");
            }

            // check if uploadId exists...
            await this.db.bucketFiles.withKeys({ })
        }

        let bucketFile = this.resolvedObject;
        if(bucketFile) {
            return this.s3ErrorContent(421, "Key already exists");
        }

        const {
            resolvedBucket: bucket,
            objectPath: path,
            uploadedFile
        } = this;

        bucketFile = await this.bfs.saveFile({
            bucket,
            path,
            contentType: this.headers["content-type"] ?? "application/octet-stream",
            files: [ uploadedFile ]
        })

        return new StatusResult(200, {
            etag: bucketFile.etag,
        });
    }
}
