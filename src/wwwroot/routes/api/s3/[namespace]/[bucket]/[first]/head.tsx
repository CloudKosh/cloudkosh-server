import Inject from "@entity-access/entity-access/dist/di/di.js";
import { buildS3ErrorXml } from "../../../../../../../server/extensions/s3/s3xml.js";
import BucketObjectPage, { IInvokeAsyncParam } from "../../../../../../../server/services/end-point/BucketObjectPage.js";
import Content, { StatusResult } from "@entity-access/server-pages/dist/Content.js";
import BucketFileService from "../../../../../../../server/services/files/BucketFileService.js";

export default class extends BucketObjectPage {

    @Inject bfs: BucketFileService;

    async invokeAsync({ bucketFile}: IInvokeAsyncParam) {

        if(!bucketFile) {
            return Content.text(buildS3ErrorXml("404", "NoSuckKey"), { status: 404 });
        }

        return new StatusResult(202, {
            "content-type": bucketFile.contentType,
            "content-length": bucketFile.size,
            "etag": bucketFile.etag
        });

    }

}