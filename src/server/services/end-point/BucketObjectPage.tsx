import Inject from "@entity-access/entity-access/dist/di/di.js";
import { Route } from "@entity-access/server-pages/dist/core/Route.js";
import Page from "@entity-access/server-pages/dist/Page.js";
import S3EndPointService from "../../extensions/s3/S3EndPointService.js";
import BucketService from "../bucket/BucketService.js";
import { verifyS3Signature } from "../../extensions/s3/S3Utils.js";
import Content from "@entity-access/server-pages/dist/Content.js";
import { buildS3ErrorXml } from "../../extensions/s3/s3xml.js";
import KoshDbContext from "../../model/KoshDbContext.js";
import DiskCacheService from "../cache/DiskCacheService.js";
import { Readable } from "node:stream";
import { LocalFile } from "@entity-access/server-pages/dist/core/LocalFile.js";
import Bucket from "../../model/entities/Bucket.js";
import BucketFile from "../../model/entities/BucketFile.js";

export interface IInvokeAsyncParam {
    accessKeyId: string,
    bucket: Bucket,
    path: string,
    bucketFile: BucketFile,
    uploadedFile: LocalFile
}

export default abstract class BucketPage extends Page {

    @Route
    bucket: string;

    @Route
    namespace: string;

    @Route
    first: string;

    @Inject db?: KoshDbContext;

    @Inject s3Service: S3EndPointService;

    @Inject bs: BucketService;

    @Inject diskCache: DiskCacheService;

    get key() {
        if(this.childPath.length) {
            return this.first + "/" + this.childPath.join("/");
        }
        return this.first;
    }

    async run() {

        let bodyStream: Readable = void 0;
        let uploadedFile: LocalFile;

        if (/put/i.test(this.request.method)) {
            uploadedFile = this.diskCache.createTempFile("tmp.dat");

            await uploadedFile.writeAll(this.request.body);

            this.registerDisposable(uploadedFile);

            bodyStream = uploadedFile.openReadStream();
        }

        let userID = void 0;

        const auth = await verifyS3Signature({
            bodyStream,
            getSecretAccessKey: async (a) => {
                const at = await this.s3Service.getSecretKey(a);
                userID = at.userID;
                return at.secretAccessKey;
            },
            headers: this.request.headers,
            method: this.request.method,
            url: this.request.url,
            basePath: "/api/s3/" + this.namespace
        });

        if(!auth.valid) {
            return Content.text(buildS3ErrorXml("403", "Signature mismatch"), { status: 403 });
        }

        this.sessionUser.userID = userID;
        await this.sessionUser.authorize();

        const bs = await this.bs.getBucket(this.namespace, this.bucket);

        const path = this.key;

        const file = await this.db.bucketFiles.withKeys({ bucketID: bs.bucketID, path }).select();

        // if(!file) {
        //     return Content.text(buildS3ErrorXml("404", "NoSuchKey"), { status: 404 });
        // }

        return await this.invokeAsync({
            accessKeyId: auth.accessKeyId,
            bucket: bs,
            path,
            bucketFile: file,
            uploadedFile
        });
    }

    abstract invokeAsync(x:IInvokeAsyncParam): Promise<Content>;

}