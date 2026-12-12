import { Query } from "@entity-access/server-pages/dist/core/Query.js";
import BucketObjectPage from "../../../../../../../server/services/end-point/BucketObjectPage.js";
import { randomUUID } from "node:crypto";

export default class extends BucketObjectPage {

    @Query("uploads")
    uploads

    async invokeObjectAsync() {

        if(this.uploads !== "") {
            return this.s3ErrorContent(421, "UnknownCommand");
        }

        // create a new temporary bucket file with 48 hours expiry ...
        const newPath = `${Date.now().toString(36)}-${randomUUID()}-${randomUUID()}-${randomUUID()}`;

        return this.s3Result("InitiateMultipartUploadResult", {
            Bucket: this.bucket,
            Key: this.key,
            UploadId: newPath
        });
    }

}