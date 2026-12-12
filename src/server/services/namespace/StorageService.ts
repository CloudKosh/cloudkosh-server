import Inject, { RegisterSingleton, ServiceProvider } from "@entity-access/entity-access/dist/di/di.js";
import StorageContent from "../../model/entities/StorageContent.js";
import { LocalFile } from "@entity-access/server-pages/dist/core/LocalFile.js";
import DiskCacheService from "../cache/DiskCacheService.js";
import EntityAccessError from "@entity-access/entity-access/dist/common/EntityAccessError.js";
import KoshDbContext from "../../model/KoshDbContext.js";
import NamespaceContent from "../../model/entities/NamespaceContent.js";
import DbLockService from "../db-lock/DbLockService.js";
import Sql from "@entity-access/entity-access/dist/sql/Sql.js";
import StorageClient from "../storage-client/StorageClientService.js";
import NamespaceStorage from "../../model/entities/NamespaceStorage.js";

@RegisterSingleton
export default class StorageService {

    @Inject
    diskCache: DiskCacheService;

    @Inject
    dbLocks: DbLockService;

    @Inject sc: StorageClient;

    async save(content: NamespaceContent, file: LocalFile) {

        using scope = ServiceProvider.createScope(this);
        const db = scope.resolve(KoshDbContext);

        const storage = await db.namespaceStorages
            .where(content,
                (x, p) => x.namespaceID === p.namespaceID
                && x.namespace.isReady === true
            )
            .orderByDescending((x) => x.writePriority)
            .first();

        await this.saveTo(db, content, storage, file);
    }

    async saveTo(
        db: KoshDbContext,
        content: NamespaceContent,
        storage: NamespaceStorage,
        file: LocalFile) {

        const { storageID } = storage;
        const { contentID } = content;

        // this will prevent simultaneous writes...
        await using _lock = await this.dbLocks.lock(`save-${storageID}-${contentID}`);

        // check if it is already saved...
        const existing = await db.storageContents.withKeys({  storageID, contentID}).select();
        if(existing?.ready) {
            return;
        }

        await using tx = await db.connection.createTransaction();

        const size = file.contentSize;
        await db.namespaces.where(content, (x, p) => x.id === p.namespaceID)
                .update({ size }, (x, p) => ({ size: x.size + Sql.cast.asBigInt(p.size)}));

        const client = this.sc.create(storage);

        await client.save(content.keyPath, file);

        await db.storageContents
            .withKeys({ storageID, contentID })
            .updateOrInsert({
                ready: true
        });

        await tx.commit();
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
                    .include((x) => x.storage)
                    .first();

                if(!sc) {
                    throw new EntityAccessError("no content stored");
                }

                await this.downloadTo(sc, keyPath, lf);
            });

        return await this.diskCache.link(cached, "file.dat", "application/octet-stream");
    }

    async downloadTo( sc: StorageContent, keyPath: string, lf: LocalFile ) {

        const { storage } = sc;

        const client = this.sc.create(storage);

        await client.download(keyPath, lf);

    }

}