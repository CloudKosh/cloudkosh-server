import Inject from "@entity-access/entity-access/dist/di/di.js";
import Workflow, { UniqueActivity } from "@entity-access/entity-access/dist/workflows/Workflow.js";
import WorkflowContext from "@entity-access/entity-access/dist/workflows/WorkflowContext.js";
import KoshDbContext from "../../model/KoshDbContext.js";
import Sql from "@entity-access/entity-access/dist/sql/Sql.js";
import Range from "../../../common/Range.js";

export default class CleanPartialUploadWorkflow extends Workflow {

    static taskGroup = "clean";

    static queue(wc: WorkflowContext) {
        return wc.queue(CleanPartialUploadWorkflow, 0, { id: `clean-partial-uploads`})
    }

    async run() {

        let start = 0;
        for(;;) {
            start = await this.clean(start);
            if(!BigInt(start)) {
                break;
            }
        }

    }

    @UniqueActivity
    async clean(start,
        @Inject db?: KoshDbContext
    ) {

        for(const _r of Range.range(0, 100)) {

            const items = await db.bucketFiles.where({ start },
                (x, p) =>
                    x.bucketFileID > p.start
                    && x.deleteAfter !== null
                    && x.deleteAfter < Sql.date.now()
                )
                .orderBy((x) => x.bucketFileID)
                .include((x) => x.blocks)
                .limit(100)
                .toArray();

            if(!items.length) {
                return 0;
            }

            for(const { bucketFileID, blocks } of items) {
                start = bucketFileID;

                await using tx = await db.connection.createTransaction();

                // delete all blocks first...
                if(blocks?.length) {
                    for(const { contentID, fileID } of blocks) {
                        // mark content as dirty
                        // only if no other blocks share same contentID
                        await db.namespaceContents
                            .where({ contentID, fileID }, (x, p) =>
                                x.contentID === p.contentID
                                && !x.fileBlocks.some((b) => b.fileID !== p.fileID))
                            .update(() => ({
                                stale: true
                            }));
                        await db.fileBlocks
                            .withKeys({ fileID, contentID})
                            .delete();
                    }
                }

                await db.bucketFiles.withKeys({ bucketFileID }).delete();

                await tx.commit();
            }

            db.changeSet.clear();
        }

        return start;
    }

}