import Inject from "@entity-access/entity-access/dist/di/di.js";
import { buildS3ErrorXml } from "../../../../../../../server/extensions/s3/s3xml.js";
import BucketObjectPage from "../../../../../../../server/services/end-point/BucketObjectPage.js";
import Content, { StatusResult } from "@entity-access/server-pages/dist/Content.js";
import BucketFileService from "../../../../../../../server/services/files/BucketFileService.js";
import { Query } from "@entity-access/server-pages/dist/core/Query.js";
import Sql from "@entity-access/entity-access/dist/sql/Sql.js";

export default class extends BucketObjectPage {

    @Inject bfs: BucketFileService;

    @Query("uploadId")
    uploadId

    async invokeObjectAsync() {

        if(this.uploadId) {
            // delete pending upload ids...

            const search = `${this.uploadId}%`;
            await this.db.bucketFiles.asQuery()
                .where({ search, bucketID: this.resolvedBucket.bucketID }, (x, p) =>
                    x.bucketID === p.bucketID
                    && Sql.text.like(x.path, p.search)
                ).update(() => ({
                    deleteAfter: Sql.date.now()
                }));

            return new StatusResult(200, {});
        }

        const bucketFile = this.resolvedObject;

        if(!bucketFile) {
            return Content.text(buildS3ErrorXml("404", "NoSuckKey"), { status: 404 });
        }

        await this.db.bucketFiles.asQuery()
            .where({ key: this.key, bucketID: this.resolvedBucket.bucketID }, (x, p) =>
                x.bucketID === p.bucketID
                && x.path === p.key
            ).update(() => ({
                deleteAfter: Sql.date.now()
            }));

        return new StatusResult(204, {
        });

    }

}