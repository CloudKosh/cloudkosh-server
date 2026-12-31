import { Query } from "@entity-access/server-pages/dist/core/Query.js";
import { Prepare } from "@entity-access/server-pages/dist/decorators/Prepare.js";
import Page from "@entity-access/server-pages/dist/Page.js";
import Inject from "@entity-access/entity-access/dist/di/di.js";
import KoshDbContext from "../../../../../../server/model/KoshDbContext.js";
import EntityAccessError from "@entity-access/entity-access/dist/common/EntityAccessError.js";
import ServerCommand from "../../../../../../server/model/entities/ServerCommand.js";
import DateTime from "@entity-access/entity-access/dist/types/DateTime.js";

@Prepare.authorize
@Prepare.parseJsonBody
export default class extends Page {

    @Query("metricGroupID")
    metricGroupID: number;

    @Query("serverID")
    serverID: string;

    @Query("containerID")
    containerID: string;

    @Inject
    db: KoshDbContext;

    async run() {

        const {
            metricGroupID,
            serverID,
            containerID,
            body: {
                commandID
            }
        } = this;


        let q = this.db.serverCommands.filtered("read").where({ metricGroupID, serverID, commandID}, (x, p) =>
            x.serverID === p.serverID
            && x.metricGroupID === p.metricGroupID
            && x.commandID === p.commandID
        );
        if(containerID) {
            q = q.where({ containerID }, (x, p) => x.containerID === p.containerID);
        }
        const cmd = await q.first();

        if(!cmd) {
            throw new EntityAccessError(`Can't find command`);
        }

        const { output, status } = this.body;

        const update = {} as Partial<ServerCommand>;

        if(output) {
            update.output = output;
        }
        if(status) {
            update.status = status;
        }

        update.dateUpdated = DateTime.now;

        await this.db.serverCommands.withKeys({ commandID })
            .update(update);

        return this.json({});
    }

}