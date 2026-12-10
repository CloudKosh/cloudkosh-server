import Inject from "@entity-access/entity-access/dist/di/di.js";
import KoshDbContext from "../../../../../../../server/model/KoshDbContext.js";
import BucketObjectPage from "../../../../../../../server/services/end-point/BucketObjectPage.js";
import Content, { StatusResult } from "@entity-access/server-pages/dist/Content.js";
import { buildS3ErrorXml } from "../../../../../../../server/extensions/s3/s3xml.js";
import BucketFileService from "../../../../../../../server/services/files/BucketFileService.js";
import { randomUUID } from "node:crypto";

export default class extends BucketObjectPage {

    @Inject db?: KoshDbContext;

    @Inject bfs?: BucketFileService;

    async invokeObjectAsync() {
        let bucketFile = this.resolvedObject;
        if(bucketFile) {
            return Content.text(buildS3ErrorXml("421", "Key already exists"), { status: 421 });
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

        const copiedHeaders = {};


        return new StatusResult(201, {
            etag: bucketFile.etag,
            "content-length": "0",
            "x-amz-request-id": randomUUID()
        });
    }
}
