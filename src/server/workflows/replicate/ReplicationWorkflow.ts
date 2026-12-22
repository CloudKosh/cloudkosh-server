import Inject from "@entity-access/entity-access/dist/di/di.js";
import Workflow, { UniqueActivity } from "@entity-access/entity-access/dist/workflows/Workflow.js";
import WorkflowContext from "@entity-access/entity-access/dist/workflows/WorkflowContext.js";
import KoshDbContext from "../../model/KoshDbContext.js";
import Range from "../../../common/Range.js";
import DateTime from "@entity-access/entity-access/dist/types/DateTime.js";
import Sql from "@entity-access/entity-access/dist/sql/Sql.js";
import StorageService from "../../services/namespace/StorageService.js";
import CacheService from "../../services/cache/CacheService.js";

export default class ReplicationWorkflow extends Workflow<number> {

    static parallelize = true;

    static queue(wc: WorkflowContext, storageID = 0) {
        return wc.queue(ReplicationWorkflow, storageID, { id: `replicate-${storageID}`});
    }


    async run() {
        let start = 0;
        if(!this.input) {
            // queue all..
            for(;;) {
                start = await this.queueReplication(start);
                if(!BigInt(start)) {
                    return;
                }
            }

            return;
        }

        const now = this.currentTime;

        for(;;) {
            start = await this.replicate(start);
            if(!BigInt(start)) {
                break;
            }
        }

        await this.endReplication(now.msSinceEpoch);
    }

    @UniqueActivity
    async queueReplication(
        start,
        @Inject db?: KoshDbContext
    ) {
        for(const _ of Range.range(0, 1000)) {
            const namespaces = await db.namespaceStorages.where({ start }, (x, p) => x.storageID > p.start)
                .limit(100)
                .orderBy((x) => x.storageID)
                .toArray();
            if(!namespaces.length) {
                return 0;
            }
            for(const { storageID } of namespaces) {
                start = storageID;
                await ReplicationWorkflow.queue(this.context, storageID);
            }
            db.changeSet.clear();
        }
        return start;
    }


    @UniqueActivity
    async replicate(
        start,
        @Inject db?: KoshDbContext,
        @Inject sc?: StorageService,
        @Inject cs?: CacheService
    ) {

        const storageID = this.input;

        const storage = await cs.getStorage(storageID);
        const { namespaceID, lastSync } = storage;

        for(const _n of Range.range(0,100)) {

            let q = db.namespaceContents.where({ start, namespaceID, storageID }, (x, p) =>
                x.namespaceID === p.namespaceID
                && x.contentID > p.start
                && !x.storageContents.some((s) => s.storageID === p.storageID && s.ready === true)
                && x.storageContents.some((s) => s.ready === true && s.storageID !== p.storageID)
            );

            if(lastSync) {
                q = q.where( {lastSync }, (x, p) => x.dateCreated > Sql.cast.asDateTime(p.lastSync));
            }

            const contents = await q.limit(100)
                .orderBy((x) => x.contentID)
                .toArray();

            if(!contents.length) {
                return 0;
            }

            for(const content of contents) {
                start = content.contentID;

                const localFile = await sc.download(content);

                // save again..
                await sc.saveTo(db, content, storage, localFile, false);
            }

            db.changeSet.clear();
        }

        return start;
    }

    @UniqueActivity
    async endReplication(
        lastSync: number,
        @Inject db?: KoshDbContext
    ) {

        const storageID = this.input;

        await db.namespaceStorages.withKeys({ storageID }).update({
            lastSync: DateTime.from(new Date(lastSync))
        });
     
    }
}