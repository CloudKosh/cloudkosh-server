import Inject from "@entity-access/entity-access/dist/di/di.js";
import BucketObjectPage from "../../../../../../../server/services/end-point/BucketObjectPage.js";
import { StatusResult } from "@entity-access/server-pages/dist/Content.js";
import BucketFileService from "../../../../../../../server/services/files/BucketFileService.js";
import { Query } from "@entity-access/server-pages/dist/core/Query.js";
import { Header } from "@entity-access/server-pages/dist/core/Header.js";
import DateTime from "@entity-access/entity-access/dist/types/DateTime.js";
import EntityAccessError from "@entity-access/entity-access/dist/common/EntityAccessError.js";
import { parseCopySourceRange } from "../../../../../../../server/extensions/s3/parseCopySourceRange.js";
import { createWriteStream } from "node:fs";

/**
 * https://www.google.com/search?zx=1797093975483&atvm=1&sxsrf=AKL5yDh0PAp2_SKdSw-uUtt011_7QAV6AA%3A1797093975226&ved=0CDgQ2_wOahgKEwjQvsXqqM6YAxUAAAAAHQAAAAAQ9AQ&mstk=AUtExfD52V5o_FFtf2XAPiStFJrrWIP3BuGFsOgmvOsdxM6YQPUNqPM_fzsrxQUYlznAgt3aCqULM4D0ZtglxEnSvAW-gtEom-aqVILEtEoJlxMtJYgQOsjF7iPy2mVderJhcFJTkQeEt9_wNEEhbCp9Wa7QqPkBxo8pV5XpOGLViIJ1tdOM-R3ESgOctmlDqtBrXiDDpf1ZDsflEaNeMQWboIqaXc_W58B2wHvj84EiQe-YnasX-RBojqPeVcQqa79PRXdW3j82UtHpplkDHuUGDoid6PYrKeljsh0gGAqJR5_6qHPuEaAe7StVD6GwtA3UP1kQeYpdFmcDi95_vwMLOJQ1pTxplpB_KMlE-bVq77JwZecBIIdeGN1QY630RdLzBCt1jjEiMyHQiDTqUS5B-8ncDuSAZulsw2CsZnyy0JVtJV3oZgjt6UQWdLntPTi0Et35uetwubk&mtid=LR4ca9_TAee-vr0P-6rT4Qo&csuir=1&aep=26&q=aws+s3+CreateMultipartUpload+api+endpoint&udm=50
 * Pending copy object
 * x-amz-copy-source: /{SourceBucket}/{UrlEncodedSourceKey}
 * 
 * Multi part 
 * x-amz-copy-source: /{SourceBucket}/{UrlEncodedSourceKey}
 * x-amz-copy-source-range: bytes={StartByte}-{EndByte}
 */

export default class extends BucketObjectPage {

    @Inject bfs?: BucketFileService;

    @Query.asNumber("partNumber")
    partNumber;

    @Query("uploadId")
    uploadId;

    @Query("tagging")
    tagging: string;

    @Header("x-amz-copy-source")
    copySource: string;

    @Header("x-amz-copy-source-range")
    copySourceRange: string;

    @Header("x-amz-metadata-directive")
    metadataDirective: string;

    async invokeObjectAsync() {

        if(this.request.URL.searchParams.has("tagging")) {
            return new StatusResult(200, {});
        }

        if(this.request.URL.searchParams.has("acl")) {
            return new StatusResult(200, {});
        }

        if(this.copySource) {
            const copyPath = this.copySource.split("/")
                .filter((x) => x !== "." && x !== "..")
                .map((x) => x.trim())
                .filter((x) => x);
            const sourceBucket = await this.bs.getBucket(this.namespace, copyPath.shift());
            const sourceBucketFile = await this.db.bucketFiles.withKeys({
                bucketID: sourceBucket.bucketID,
                path: copyPath.join("/")
            }).select();
            const sourceFile = await this.bfs.downloadFile(sourceBucketFile);
            this.uploadedFile = this.tfs.createTempFile();
            if(this.copySourceRange) {
                const { start, end } = parseCopySourceRange(this.copySourceRange, sourceFile.contentSize);
                await sourceFile.writeTo(createWriteStream(this.uploadedFile.path), { start, end });
            } else {
                this.uploadedFile = sourceFile;
            } 
        }

        if(this.uploadedFile.contentSize <= 0) {
            this.logRequest();
            throw new EntityAccessError("Request body was not supplied for upload");
        }

        const {
            resolvedBucket: bucket,
            uploadedFile
        } = this;

        let path = this.objectPath;

        let deleteAfter = void 0;

        if(this.uploadId) {

            if(!this.partNumber) {
                return this.s3ErrorContent(414, "PartNumber is missing");
            }

            // check if uploadId exists...
            const exists = await this.db.bucketFiles.withKeys({ bucketID: bucket.bucketID, path: this.uploadId }).select();
            if(!exists) {
                return this.s3ErrorContent(414, "Invalid UploadId");
            }

            // hash is safe it will not be used by the clients...
            path = this.uploadId + "#" + this.partNumber;

            deleteAfter = DateTime.now.addDays(2);
        }

        const bucketFile = await this.bfs.saveFile({
            bucket,
            path,
            contentType: this.headers["content-type"] ?? "application/octet-stream",
            files: [ uploadedFile ],
        })

        if(deleteAfter) {
            await this.db.bucketFiles.withKeys({ bucketFileID: bucketFile.bucketFileID})
                .update({ deleteAfter });
        }

        if(this.copySource) {
            return this.s3Result("CopyPartResult", {
                LastModified: bucketFile.dateUpdated.toISOString(),
                ETag: `"${bucketFile.etag}"`
            });
        }

        return new StatusResult(200, {
            etag: `"${bucketFile.etag}"`,
        });
    }
}
