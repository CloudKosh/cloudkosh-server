import Inject from "@entity-access/entity-access/dist/di/di.js";
import BucketObjectPage from "../../../../../../../server/services/end-point/BucketObjectPage.js";
import { StatusResult } from "@entity-access/server-pages/dist/Content.js";
import BucketFileService from "../../../../../../../server/services/files/BucketFileService.js";

export default class extends BucketObjectPage {

    @Inject bfs: BucketFileService;

    async invokeObjectAsync() {

        const bucketFile = this.resolvedObject;
        if(!bucketFile) {
            return this.s3ErrorContent(404, "NoSuckKey");
        }

        return new StatusResult(202, {
            "content-type": bucketFile.contentType,
            "content-length": bucketFile.size,
            "last-modified": bucketFile.dateUpdated.toISOString(),
            "etag": bucketFile.etag
        });

    }

}