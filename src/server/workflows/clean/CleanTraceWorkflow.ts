import Inject from "@entity-access/entity-access/dist/di/di.js";
import Workflow, { UniqueActivity } from "@entity-access/entity-access/dist/workflows/Workflow.js";
import KoshDbContext from "../../model/KoshDbContext.js";
import DateTime from "@entity-access/entity-access/dist/types/DateTime.js";
import WorkflowContext from "@entity-access/entity-access/dist/workflows/WorkflowContext.js";

export default class CleanTraceWorkflow extends Workflow {

    static taskGroup = "clean";

    static queue(wc: WorkflowContext) {
        return wc.queue(CleanTraceWorkflow, 0, { id: `clean-stale-trace`})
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
    async clean(
        start,
        @Inject db?: KoshDbContext
    ) {
        let old = DateTime.now.addDays(-7);
        let total = 0;
        for(let i=0;i<100;i++) {
            let n = await db.logItems.asQuery()
                .delete({ old }, (x, p) => x.dateCreated < p.old);
            n += await db.serverMetrics.asQuery()
                .delete({ old }, (x, p) => x.dateUpdated < p.old);
            n += await db.containerMetrics.asQuery()
                .delete({ old }, (x, p) => x.dateUpdated < p.old);
            if(!n) {
                break;
            }
            total++;
        }
        old = DateTime.now.addDays(-1);
        for(let i=0;i<100;i++) {
            let n = await db.metricItems.asQuery()
                .delete({ old }, (x, p) => x.dateCreated < p.old);
            if(!n) {
                break;
            }
            total++;
        }
        if(!total) {
            return 0;
        }
        return start++;
    }

}