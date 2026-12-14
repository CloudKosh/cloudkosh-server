import Inject from "@entity-access/entity-access/dist/di/di.js";
import BucketObjectPage from "../../../../../../../server/services/end-point/BucketObjectPage.js";
import { StatusResult, TempFileResult } from "@entity-access/server-pages/dist/Content.js";
import BucketFileService from "../../../../../../../server/services/files/BucketFileService.js";
import { Query } from "@entity-access/server-pages/dist/core/Query.js";

export default class extends BucketObjectPage {

    @Inject bfs: BucketFileService;

    @Query("tagging")
    tagging: string;

    @Query("acl")
    acl: string;

    async invokeObjectAsync() {
        const bucketFile = this.resolvedObject;
        if(!bucketFile) {
            return this.s3ErrorContent(404, "NoSuckKey");
        }

        if(this.request.URL.searchParams.has("tagging")) {
            return this.s3Result("Tagging", {
                TagSet: {}
            });
        }
        if(this.request.URL.searchParams.has("acl")) {
            return this.s3Result("AccessControlPolicy", {
            });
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