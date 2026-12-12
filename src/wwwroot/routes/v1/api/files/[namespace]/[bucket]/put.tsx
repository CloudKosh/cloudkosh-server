import Inject from "@entity-access/entity-access/dist/di/di.js";
import Page from "@entity-access/server-pages/dist/Page.js";
import { Route } from "@entity-access/server-pages/dist/core/Route.js";
import { requireAuthorization } from "../../../../../../../common/requireAuthorization.js";
import BucketService from "../../../../../../../server/services/bucket/BucketService.js";
import BucketFileService from "../../../../../../../server/services/files/BucketFileService.js";
import DiskCacheService from "../../../../../../../server/services/cache/DiskCacheService.js";
import { LocalFile } from "@entity-access/server-pages/dist/core/LocalFile.js";
import EntityAccessError from "@entity-access/entity-access/dist/common/EntityAccessError.js";
import KoshDbContext from "../../../../../../../server/model/KoshDbContext.js";
import Sql from "@entity-access/entity-access/dist/sql/Sql.js";

@requireAuthorization
export default class extends Page<{
    urls: string[],
    keys: string[]
}> {

    @Route("namespace")
    namespace: string;

    @Route("bucket")
    bucket: string;

    @Inject fileService: BucketFileService;

    @Inject bucketService: BucketService;

    @Inject diskCache: DiskCacheService;

    @Inject db: KoshDbContext;

    async run() {

        const { keys, urls } = this.body;

        const bucket = await this.bucketService.getBucket(this.namespace, this.bucket);

        let files = [] as LocalFile[];

        if(urls) {
            files = await Promise.all(urls.map((x) => this.diskCache.download(x)));
        } else if(keys) {
            const bfs = await this.db.bucketFiles
                .where({ id: bucket.bucketID, keys}, (x, p) =>
                    x.bucketID === p.id
                    && Sql.in(x.path, p.keys) 
                ).toArray();
            files = await Promise.all(keys.map((key) => 
                this.fileService.downloadFile(bfs.find((x) => x.path === key))
            ));
        } else {
            throw new EntityAccessError("either keys or urls must be specified");
        }

        await this.fileService.saveFile({
            bucket,
            path: this.childPath.join("/"),
            files
        });

        return this.json({
            saved: this.childPath.join("/")
        })
    }

}