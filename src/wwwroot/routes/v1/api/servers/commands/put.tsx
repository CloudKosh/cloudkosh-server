import { Query } from "@entity-access/server-pages/dist/core/Query.js";
import { Prepare } from "@entity-access/server-pages/dist/decorators/Prepare.js";
import Page from "@entity-access/server-pages/dist/Page.js";
import Inject from "@entity-access/entity-access/dist/di/di.js";
import KoshDbContext from "../../../../../../server/model/KoshDbContext.js";
import EntityAccessError from "@entity-access/entity-access/dist/common/EntityAccessError.js";

@Prepare.authorize
@Prepare.parseJsonBody
export default class extends Page {

    @Query("metricGroupID")
    metricGroupID: number;

    @Query("serverID")
    serverID: string;

    @Query("commandID")
    commandID: number;

    @Query("containerID")
    containerID: string;

    @Inject
    db: KoshDbContext;

    async run() {
        let q = this.db.serverCommands.filtered("read").where(this, (x, p) =>
            x.serverID === p.serverID
            && x.metricGroupID === p.metricGroupID
            && x.commandID === p.commandID
        );
        if(this.containerID) {
            q = q.where(this, (x, p) => x.containerID === p.containerID);
        }
        const cmd = await q.first();

        if(!cmd) {
            throw new EntityAccessError(`Can't find command`);
        }

        await this.db.serverCommands.withKeys({ commandID: this.commandID })
            .update({
                output: this.body.output
            })

        return this.json({});
    }

}