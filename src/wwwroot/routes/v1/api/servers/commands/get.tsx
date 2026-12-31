import { Query } from "@entity-access/server-pages/dist/core/Query.js";
import { Prepare } from "@entity-access/server-pages/dist/decorators/Prepare.js";
import Page from "@entity-access/server-pages/dist/Page.js";
import PgEvents from "../../../../../../server/services/messaging/PgEvents.js";
import Inject from "@entity-access/entity-access/dist/di/di.js";
import Content from "@entity-access/server-pages/dist/Content.js";
import KoshDbContext from "../../../../../../server/model/KoshDbContext.js";
import { ChannelNames } from "../../../../../../common/ChannelNames.js";
import DateTime from "@entity-access/entity-access/dist/types/DateTime.js";

@Prepare.authorize
export default class extends Page {

    @Query("metricGroupID")
    metricGroupID: number;

    @Query("serverGroup")
    serverGroup: string;

    @Query("serverID")
    serverID: string;

    @Inject
    pgEvents: PgEvents;

    @Inject
    db: KoshDbContext;

    async run() {

        return Content.eventSourceResult(this.listenIterable());
    }
    async * listenIterable() {

        const { metricGroupID, serverID } = this;

        const g = ChannelNames.command({ metricGroupID, serverID });

        // only last few minutes..
        let since = DateTime.now.addMinutes(-5);

        const q = this.db.serverCommands.filtered("read")
            .where({ metricGroupID, serverID}, (x, p) => x.metricGroupID === p.metricGroupID
                && x.serverID === p.serverID
                && x.status === "queued");

        let last = 0;

        for(const pending of await q.where({ since }, (x, p) => x.dateCreated > p.since)
                .orderBy((x) => x.commandID)
                .toArray()) {
            yield { data: pending };
            last = pending.commandID;
        }

        for await(const _msg of this.pgEvents.listenIterable(g, { signal: this.signal })) {

            const all = await q.where({ last}, (x, p)=>x.commandID > p.last)
                .orderBy((x) => x.commandID)
                .toArray();
            for(const cmd of all) {
                yield { data: cmd };
                last = cmd.commandID;
            }
        }
    }

}