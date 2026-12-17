import Inject, { RegisterSingleton, ServiceProvider } from "@entity-access/entity-access/dist/di/di.js";
import KoshDbContext from "../../model/KoshDbContext.js";
import { LocalFile } from "@entity-access/server-pages/dist/core/LocalFile.js";
import HashService from "../hash/HashService.js";
import DbLockService from "../db-lock/DbLockService.js";
import EntityAccessError from "@entity-access/entity-access/dist/common/EntityAccessError.js";
import StorageService from "./StorageService.js";
import Range from "../../../common/Range.js";
import NamespaceContent from "../../model/entities/NamespaceContent.js";
import { areFilesEqual } from "../../../common/files/FileApi.js";
import DiskCacheService from "../cache/DiskCacheService.js";
import CacheService from "../cache/CacheService.js";

@RegisterSingleton
export default class NamespaceContentService {

    @Inject
    private hashService: HashService;

    @Inject
    private lockService: DbLockService;

    @Inject
    private storageService: StorageService;

    @Inject
    private diskCache: DiskCacheService;

    @Inject
    private cacheService: CacheService;

    async download(content: NamespaceContent) {
        const { namespaceID, sha256, keyPath } = content;

        const path = `local-content-cache/${keyPath}`;

        return await this.diskCache.getOrCreateAsync(path, async (lf) =>{

            const sha256Base24 = sha256.toString("base64url");

            const storage = await this.cacheService.getNamespaceStorage(namespaceID, "read");

            // we should wait if someone is still saving the file for same content id
            await using _lock = await this.lockService.lock(`save-content-${namespaceID}-${sha256Base24}`);

            using scope = ServiceProvider.createScope(this);
            const db = scope.resolve(KoshDbContext);

            const storageContent = await db.storageContents
                .where(content,
                    (x, p) => x.contentID === p.contentID && x.ready === true
                )
                .orderByDescending(storage, (x, p) => x.storageID === p.storageID)
                .first();

            await this.storageService.downloadTo(storageContent.storageID, content.keyPath, lf);

        });

    }

    async save(namespaceID, file: LocalFile) {

        const sha256 = await this.hashService.hashFile(file);

        // we are assuming that 256mb would be saved in 90 seconds...
        // however even blocks of 64mb can be saved..

        const sha256Base24 = sha256.toString("base64url");

        for await(const _r of Range.timeRange(90000,15000)) {

            await using _lock = await this.lockService.lock(`save-content-${namespaceID}-${sha256Base24}`);

            using scope = ServiceProvider.createScope(this);
            const db = scope.resolve(KoshDbContext);

            const ns = await db.namespaces.withKeys({ id: namespaceID }).select();
            if(!ns.isReady) {
                throw new EntityAccessError(`At least one remote storage must be added to the namespace.`);
            }

            let c = await db.namespaceContents
                .withKeys({ namespaceID, sha256 })
                .select();

            if(c?.ready && !c.stale) {
                if(await this.isContentSame(c, file)) {
                    return c.contentID;
                }
                // there may be collision or failed upload
            }

            /**
             * Why we are not using transaction here?
             *
             * 1. It can take longer to save file on remote cloud storage.
             * 2. Though rare, we don't want to stress postgres, larger timed transactions often lead to deadlocks.
             * 3. The logic is already running inside a db-lock, so chances of duplication is rare.
             */
            
            let keyPath = "";

            // insert...
            c = await db.namespaceContents.statements.insert({
                namespaceID,
                keyPath,
                /** We should write hash only after successful storage save operation */
                size: file.contentSize
            });

            const { contentID } = c;

            keyPath = `${sha256.toString("hex")}.${c.contentID}`;

            // 2 level of directories are better for local file caching
            keyPath = `${keyPath.substring(0,2)}/${keyPath.substring(2,4)}/${keyPath}`;

            c.keyPath = keyPath;

            await this.storageService.save(c, file);

            await db.namespaceContents.withKeys({
                namespaceID,
                contentID,
            }).update({
                sha256,
                keyPath,
                ready: true
            });

            return c.contentID;
        }
        throw new EntityAccessError(`Could not store content`);
    }

    async isContentSame(c: NamespaceContent, file: LocalFile) {
        try {
            const saved = await this.storageService.download(c);
            return await areFilesEqual(file.path, saved.path);
        } catch (error) {
            console.error(error);
            // ServerLogger.error(error);
        }
        return false;
    }

}