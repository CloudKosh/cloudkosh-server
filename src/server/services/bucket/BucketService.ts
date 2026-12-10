import Inject, { RegisterScoped } from "@entity-access/entity-access/dist/di/di.js";
import KoshDbContext from "../../model/KoshDbContext.js";
import { SessionUser } from "@entity-access/server-pages/dist/core/SessionUser.js";
import CacheService from "../cache/CacheService.js";
import EntityAccessError from "@entity-access/entity-access/dist/common/EntityAccessError.js";
import Namespace from "../../model/entities/Namespace.js";
import Bucket from "../../model/entities/Bucket.js";

@RegisterScoped
export default class BucketService {

    @Inject db: KoshDbContext;

    @Inject sessionUser: SessionUser;

    @Inject cacheService: CacheService;

    async getBucket(namespace: string, bucket: string, mode: "read" | "modify" = "read"): Promise<Bucket> {

        const nsKey = `${mode}-${this.sessionUser.userID}-${namespace}`
        const ns: Namespace = await this.cacheService.appCache.getOrCreateAsync(nsKey, async () => this.db.namespaces
                .filtered(mode)
                .where({ namespace, bucket },
                    (x, p) =>
                        x.name === p.namespace
                )
                .first()
        );

        if(!ns) {
            throw new EntityAccessError(`Access denied`);
        }

        const key = `${mode}-${this.sessionUser.userID}-${namespace}-${bucket}`;
        return this.cacheService.appCache
            .getOrCreateAsync(key, async () => {
                    let b = await this.db.buckets
                        .filtered(mode)
                        .where({ namespace, bucket },
                            (x, p) =>
                                x.namespace.name === p.namespace
                                && x.name === p.bucket
                        )
                        .first();

                    if(!b) {
                        b = this.db.buckets.add({
                            namespaceID: ns.id,
                            name: bucket
                        });

                        await this.db.saveChanges();
                    }
                    return b;
                }
            );
        
    }

}