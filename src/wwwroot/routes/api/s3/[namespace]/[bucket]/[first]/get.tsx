import Inject from "@entity-access/entity-access/dist/di/di.js";
import BucketObjectPage from "../../../../../../../server/services/end-point/BucketObjectPage.js";
import { TempFileResult } from "@entity-access/server-pages/dist/Content.js";
import BucketFileService from "../../../../../../../server/services/files/BucketFileService.js";

export default class extends BucketObjectPage {

    @Inject bfs: BucketFileService;

    async invokeObjectAsync() {

        const bucketFile = this.resolvedObject;
        if(!bucketFile) {
            return this.s3ErrorContent(404, "NoSuckKey");
        }

        const file = await this.bfs.downloadFile(bucketFile);
        return new TempFileResult(file, {
            contentType: bucketFile.contentType,
            headers: {
                etag: bucketFile.etag,
                "last-modified": bucketFile.dateUpdated.toISOString()
            }
        });

    }

}