import Inject, { RegisterSingleton, ServiceProvider } from "@entity-access/entity-access/dist/di/di.js";
import { LocalFile } from "@entity-access/server-pages/dist/core/LocalFile.js";
import DiskCacheService from "../cache/DiskCacheService.js";
import EntityAccessError from "@entity-access/entity-access/dist/common/EntityAccessError.js";
import KoshDbContext from "../../model/KoshDbContext.js";
import NamespaceContent from "../../model/entities/NamespaceContent.js";
import DbLockService from "../db-lock/DbLockService.js";
import Sql from "@entity-access/entity-access/dist/sql/Sql.js";
import StorageClient from "../storage-client/StorageClientService.js";
import NamespaceStorage from "../../model/entities/NamespaceStorage.js";
import CacheService from "../cache/CacheService.js";

@RegisterSingleton
export default class StorageService {

    @Inject
    diskCache: DiskCacheService;

    @Inject
    dbLocks: DbLockService;

    @Inject sc: StorageClient;

    @Inject
    private cacheService: CacheService;

    async save(content: NamespaceContent, file: LocalFile) {

        const storage = await this.cacheService.getNamespaceStorage(content.namespaceID, "write");

        using scope = ServiceProvider.createScope(this);
        const db = scope.resolve(KoshDbContext);

        await this.saveTo(db, content, storage, file);
    }

    async saveTo(
        db: KoshDbContext,
        content: NamespaceContent,
        storage: NamespaceStorage,
        file: LocalFile,
        updateNamespaceStats = true
    ) {

        const { storageID } = storage;
        const { contentID } = content;

        // this will prevent simultaneous writes...
        await using _lock = await this.dbLocks.lock(`save-${storageID}-${contentID}`);

        // check if it is already saved...
        const existing = await db.storageContents.withKeys({  storageID, contentID}).select();
        if(existing?.ready) {
            return;
        }

        /**
         * Since this is running inside a db-lock, we will not stress
         * postgres with longer transaction time as saving this in remote
         * storage can take longer.
         */

        const size = file.contentSize;

        const client = this.sc.create(storage);

        await client.save(content.keyPath, file);

        await db.storageContents
            .withKeys({ storageID, contentID })
            .updateOrInsert({
                ready: true
        });

        if(updateNamespaceStats) {
            await db.namespaces.where(content, (x, p) => x.id === p.namespaceID)
                .update({ size }, (x, p) => ({
                    size: x.size + Sql.cast.asBigInt(p.size),
                    blocks: x.blocks + 1
                }));
        }

        await db.namespaceStorages.where(storage, (x, p) =>
                x.namespaceID === p.namespaceID
                && x.storageID === p.storageID
            )
            .update({ size }, (x, p) => ({
                size: x.size + Sql.cast.asBigInt(p.size),
                blocks: x.blocks + 1
            }));


    }

    async download({ namespaceID, contentID, keyPath }: Partial<NamespaceContent>) {
        /**
         * Since keyPath already contains two folders,
         * we want to avoid created too many nested folders.
         *
         * contentID is already unique, so we don't need to
         * add namespaceID to path
         */
        const path = `${keyPath}-${BigInt(contentID).toString(36)}`;
        const cached = await this.diskCache.getOrCreateAsync(path, async (lf) => {
            using scope = ServiceProvider.createScope(this);
            const db = scope.resolve(KoshDbContext);
                const sc = await db.storageContents
                    .where({ namespaceID, contentID},
                        (x, p) => x.contentID === p.contentID
                            && x.storage.namespaceID === p.namespaceID
                            && x.ready === true
                        )
                    .orderByDescending((x) => x.storage.readPriority)
                    .first();

                if(!sc) {
                    throw new EntityAccessError("no content stored");
                }

                await this.downloadTo(sc.storageID, keyPath, lf);
            });

        return await this.diskCache.link(cached, "file.dat", "application/octet-stream");
    }

    async downloadTo( storageID: number, keyPath: string, lf: LocalFile ) {

        const storage = await this.cacheService.getStorage(storageID);

        const client = this.sc.create(storage);

        await client.download(keyPath, lf);

    }

}