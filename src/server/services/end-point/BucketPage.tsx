import Inject, { ServiceProvider } from "@entity-access/entity-access/dist/di/di.js";
import { Route } from "@entity-access/server-pages/dist/core/Route.js";
import Page from "@entity-access/server-pages/dist/Page.js";
import S3EndPointService from "../../extensions/s3/S3EndPointService.js";
import BucketService from "../bucket/BucketService.js";
import { verifyS3Signature } from "../../extensions/s3/S3Utils.js";
import Content from "@entity-access/server-pages/dist/Content.js";
import { buildS3ErrorXml, buildS3Xml } from "../../extensions/s3/s3xml.js";
import KoshDbContext from "../../model/KoshDbContext.js";
import { Readable } from "node:stream";
import { LocalFile } from "@entity-access/server-pages/dist/core/LocalFile.js";
import Bucket from "../../model/entities/Bucket.js";
import BucketFile from "../../model/entities/BucketFile.js";
import { SessionUser } from "@entity-access/server-pages/dist/core/SessionUser.js";
import { randomUUID } from "node:crypto";
import TempFileService from "../cache/TempFileService.js";
import { styleText } from "node:util";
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

    @Inject protected tfs: TempFileService;

    protected resolvedBucket: Bucket;
    protected resolvedObject: BucketFile;
    protected uploadedFile: LocalFile;
    protected objectPath: string;

    async run() {

        this.response.setHeader("x-amz-request-id", randomUUID());

        let bodyStream: Readable = void 0;
        let uploadedFile: LocalFile;

        if (/^(put|post)$/i.test(this.request.method)) {
            uploadedFile = this.tfs.createTempFile("tmp.dat");
            this.uploadedFile = uploadedFile;

            await uploadedFile.writeAll(this.request);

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
            return this.s3ErrorContent(403, auth.errorCode);
        }

        if(auth.decodedStream  && auth.decodedStream !== bodyStream) {
            // console.log(JSON.stringify({
            //     warning: "incoming-stream-re-written"
            // }))
            this.uploadedFile = this.tfs.createTempFile("tmp.dat");

            await this.uploadedFile.writeAll(auth.decodedStream);
        }

        const sessionUser = ServiceProvider.resolve(this, SessionUser);
        Object.defineProperty(this, "sessionUser", { value: sessionUser });
        this.sessionUser.userID = userID;
        // @ts-expect-error readonly
        this.sessionUser.isAuthorized = true;

        this.resolvedBucket = await this.bs.getBucket(this.namespace, this.bucket);
        
        return await this.invokeBucketAsync();
    }

    abstract invokeBucketAsync(): Promise<Content>;

    protected s3ErrorContent(status: number, message: string) {
            return Content.text(buildS3ErrorXml(status.toString(), message), { status, contentType: "application/xml" });
    }

    protected s3Result(root: string, payload, status = 200, log = false) {
        const text = buildS3Xml(root, payload);
        if(log) {
            console.log(styleText("yellow", text));
        }
        return Content.text(text, { status, contentType: "application/xml"});
    }

    protected logRequest() {
        console.log(this.request.URL.toString());
        console.log(Object.entries(this.request.headers).map(([x,y]) => `${x}: ${y}`).join("\n"));
    }

}