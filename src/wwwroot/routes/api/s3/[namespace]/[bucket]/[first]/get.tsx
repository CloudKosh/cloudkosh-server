import Inject from "@entity-access/entity-access/dist/di/di.js";
import { buildS3ErrorXml } from "../../../../../../../server/extensions/s3/s3xml.js";
import BucketObjectPage from "../../../../../../../server/services/end-point/BucketPage.js";
import Content, { TempFileResult } from "@entity-access/server-pages/dist/Content.js";
import BucketFileService from "../../../../../../../server/services/files/BucketFileService.js";

export default class extends BucketObjectPage {

    @Inject bfs: BucketFileService;

    async invokeBucketAsync() {

        const bucketFile = this.resolvedObject;
        if(!bucketFile) {
            return Content.text(buildS3ErrorXml("404", "NoSuckKey"), { status: 404 });
        }

        const file = await this.bfs.downloadFile(bucketFile);
        return new TempFileResult(file, {
            contentType: bucketFile.contentType,
            headers: {
                etag: bucketFile.etag
            }
        });

    }

}