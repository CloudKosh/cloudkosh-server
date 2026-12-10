import Content from "@entity-access/server-pages/dist/Content.js";
import BucketPage from "../../../../../../server/services/end-point/BucketPage.js";
import { buildS3ErrorXml, buildS3Xml } from "../../../../../../server/extensions/s3/s3xml.js";
import { Query } from "@entity-access/server-pages/dist/core/Query.js";
import Sql from "@entity-access/entity-access/dist/sql/Sql.js";

export default class extends BucketPage {

    @Query
    prefix: string;

    @Query.asNumber("max-keys")
    maxKeys = 1000;

    @Query("continuation-token")
    continuationToken: string;

    async invokeBucketAsync() {

        const bucket = this.resolvedBucket;
        if(!bucket) {
            return Content.text(buildS3ErrorXml("404", "NoSuckBucket"), { status: 404 });
        }

        let start = 0;

        if(this.continuationToken) {
            const p = JSON.parse(Buffer.from(this.continuationToken, "base64").toString("utf-8"));
            this.prefix = p.prefix;
            start = p.start;
        }

        let q = this.db.bucketFiles
            .where(this.resolvedBucket,
                (x, p) => x.bucketID === p.bucketID);
        
        if(this.prefix) {
            q = q.where(this, (x,p) => Sql.text.startsWith(x.path, p.prefix));
        }

        const size = this.maxKeys ?? 1000;

        const items = await q
            .orderBy((x) => x.path)
            .toPage(start, size);

        let NextContinuationToken = void 0;
        if(items.more) {
            NextContinuationToken = Buffer.from(JSON.stringify({
                prefix: this.prefix,
                start: start + size
            }), "utf-8").toString("base64");
        }
        const xml = buildS3Xml('ListBucketResult', {
            Name: bucket.name,
            Prefix: this.prefix,
            MaxKeys: 1000,
            IsTruncated: false,
            NextContinuationToken,
            Contents: items.items.map((obj) => ({
                Key: obj.path, // Automatically escapes '&', '<', '>' in filenames
                LastModified: obj.dateUpdated.toISOString(),
                ETag: `"${obj.etag}"`,
                Size: obj.size,
                StorageClass: 'STANDARD',
            })),
        });
        return Content.text(xml, {
            status: 200,
            contentType: "text/xml"
        });
    }
}