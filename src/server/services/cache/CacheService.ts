import { RegisterSingleton, ServiceProvider } from "@entity-access/entity-access/dist/di/di.js";
import { cacheFor, ICacheContainer, ObjectCache } from "../../../common/cacheFor.js";
import KoshDbContext from "../../model/KoshDbContext.js";
import TimedCache from "@entity-access/entity-access/dist/common/cache/TimedCache.js";
import EntityAccessError from "@entity-access/entity-access/dist/common/EntityAccessError.js";

@RegisterSingleton
export default class CacheService implements ICacheContainer<CacheService>
{

    declare cache: ObjectCache<CacheService>;

    appCache = new TimedCache();

    @cacheFor()
    async getBucket(ns: string, name: string) {
        const { id: nsID } = await this.getNamespace(ns);
        using scope = ServiceProvider.createScope(this);
        const db = scope.resolve(KoshDbContext);
        return await db.buckets.where({ nsID, name }, (x, p) =>
            x.name === p.name
            && x.namespaceID === p.nsID
        ).firstOrFail()
    }

    @cacheFor()
    async getNamespace(ns: string) {
        ns = ns.trim().toLowerCase();
        using scope = ServiceProvider.createScope(this);
        const db = scope.resolve(KoshDbContext);
        return await db.namespaces.where({ ns }, (x, p) =>
            x.name === p.ns
        ).firstOrFail();
    }

    @cacheFor()
    async getStorage(storageID: number) {
        using scope = ServiceProvider.createScope(this);
        const db = scope.resolve(KoshDbContext);
        return await db.namespaceStorages
            .where({ storageID },
                (x, p) => x.storageID === p.storageID
            ).firstOrFail(`No storage found for ${storageID}`);
    }
    

    @cacheFor()
    async getNamespaceStorage(namespaceID: number, mode: "read" | "write") {
        using scope = ServiceProvider.createScope(this);
        const db = scope.resolve(KoshDbContext);
        const q = db.namespaceStorages
            .where({ namespaceID },
                (x, p) => x.namespaceID === p.namespaceID
                && x.namespace.isReady === true
            );
        const storage = mode === "write"
            ? await q
                .orderByDescending((x) => x.writePriority)
                .first()
            : await q
                .orderByDescending((x) => x.readPriority)
                .first();

        if(!storage) {
            throw new EntityAccessError("No storage defined for namespace");
        }
        return storage;
    }
 
}