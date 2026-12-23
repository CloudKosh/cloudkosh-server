import Inject, { RegisterScoped } from "@entity-access/entity-access/dist/di/di.js";
import KoshDbContext from "../../model/KoshDbContext.js";
import Bucket from "../../model/entities/Bucket.js";
import { LocalFile } from "@entity-access/server-pages/dist/core/LocalFile.js";
import HashService from "../hash/HashService.js";
import NamespaceContentService from "../namespace/NamespaceContentService.js";
import BucketFile from "../../model/entities/BucketFile.js";
import DiskCacheService from "../cache/DiskCacheService.js";
import DateTime from "@entity-access/entity-access/dist/types/DateTime.js";
import path, { parse } from "path";
import { link, unlink } from "fs/promises";
import Sql from "@entity-access/entity-access/dist/sql/Sql.js";
import { existsSync } from "fs";
import FileOrganizerService from "./FileOrganizerService.js";
import EntityAccessError from "@entity-access/entity-access/dist/common/EntityAccessError.js";
import CacheService from "../cache/CacheService.js";
import StorageClientService from "../storage-client/StorageClientService.js";
import TempFileService from "../cache/TempFileService.js";

@RegisterScoped
export default class BucketFileService {

    @Inject
    db: KoshDbContext;

    @Inject
    hashService: HashService;

    @Inject
    contentService: NamespaceContentService;

    @Inject
    diskCache: DiskCacheService;

    @Inject
    reOrganizer: FileOrganizerService;

    @Inject
    cacheService: CacheService;

    @Inject
    scs: StorageClientService;

    @Inject
    tfs: TempFileService;

    async getBucketFile({ bucketID }: { bucketID: number }, path: string, mode: "read" | "modify" = "read") {
        return await this.db.bucketFiles
            .filtered(mode)
            .where({ bucketID, path },
                (x, p) =>
                    x.bucketID === p.bucketID
                    && x.path === p.path
            ).first();
    }

    async getFile(bucketID:number, objectPath: string) {

        const file = await this.getBucketFile({ bucketID }, objectPath);
        if(!file) {
            // download from remote..
            const importTask = await this.cacheService.getImportTask(bucketID);
            if(!importTask) {
                return null;
            }
            const bucket = await this.cacheService.getBucketByID(bucketID);
            const client = this.scs.create(importTask);
            using tf = await this.tfs.createDisposableFile("file" + parse(objectPath).ext);
            await client.download(objectPath, tf);
            await this.saveFile({
                bucket,
                path: objectPath,
                files: [tf]
            });
            return null;
        }
        return await this.downloadFile(file);
    }

    async downloadFile(file: BucketFile) {
        const updated = DateTime.from(file.dateUpdated);
        const localPath = `bucket-files/${file.bucketFileID}/${updated.msSinceEpoch.toString(36)}`
        const lf = await this.diskCache.getOrCreateAsync(localPath, async (f) => {

            // download all contents...
            const contents = await this.db.fileBlocks
                .where(file,
                    (x, p) => x.fileID === p.bucketFileID)
                .orderBy((x) => x.order)
                .include((x) => x.content)
                .toArray();

            const files = await Promise.all(contents.map((x) => this.contentService.download(x.content)));

            // for one to one file, we should just link...
            // to save space...
            if(contents.length === 1) {
                // this is long term link
                // not a temp file link
                const first = files[0];
                if(existsSync(f.path)) {
                    await unlink(f.path);
                }
                await link(first.path, f.path);
                return;
            }

            for(const block of files) {
                for await(const buffer of block.readBuffers()) {
                    await f.append(buffer);
                }
            }

        });
        return await this.diskCache.link(lf, path.basename(localPath), file.contentType);
    }

    async deleteFile(keys: string[]) {
        
    }

    async saveFile({
        bucket: { bucketID, namespaceID },
        path,
        contentType,
        files
    }: {
        bucket: Bucket,
        files?: LocalFile[],
        path: string,
        contentType?: string
    }) {

        if(!files.length) {
            throw new EntityAccessError("No files provided");
        }
        files = await this.reOrganizer.reorganize(files);
        if(!files.length) {
            throw new EntityAccessError("Files reorganization failed");
        }

        const contentIDs = await Promise.all(files.map(
            (x) =>
                this.contentService.save(namespaceID, x)
            )
        );

        await using tx = await this.db.connection.createTransaction();

        const size = files.reduce((p, x) => x.contentSize + p,0);
        if(!size) {
            throw new EntityAccessError("Cannot store zero sized file");
        }

        if(!contentType) {
            contentType = "application/octet-stream";
        }

        const dateCreated = DateTime.now;
        
        const bucketFile = await this.db.bucketFiles.statements.insert({
            bucketID,
            path,
            contentType,
            dateCreated,
            dateUpdated: dateCreated,
            size,
            etag: ""
        });

        const { bucketFileID } = bucketFile;

        let order = 0;

        const eTag = [];

        for(const c of contentIDs) {
            eTag.push(c);
            await this.db.fileBlocks.statements.insert({
                fileID: bucketFileID,
                contentID: c,
                order
            });
            order++;
        }

        const etag = this.hashService.hash(JSON.stringify(eTag)).toString("hex");
        await this.db.bucketFiles
            .withKeys({ bucketFileID })
            .update({
                etag
            });

        await tx.commit();

        bucketFile.etag = etag;

        await this.db.buckets.where({ bucketID}, (x, p) => x.bucketID === p.bucketID)
            .update({ etag, size}, (x, p) => ({
                size: x.size + Sql.cast.asBigInt(p.size)
            }));

        return bucketFile;

    }

}