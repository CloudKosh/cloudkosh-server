import { Query } from "@entity-access/server-pages/dist/core/Query.js";
import { Prepare } from "@entity-access/server-pages/dist/decorators/Prepare.js";
import Page from "@entity-access/server-pages/dist/Page.js";
import Inject from "@entity-access/entity-access/dist/di/di.js";
import Content from "@entity-access/server-pages/dist/Content.js";
import KoshDbContext from "../../../../../../../server/model/KoshDbContext.js";
import PgEvents from "../../../../../../../server/services/messaging/PgEvents.js";
import { ChannelNames } from "../../../../../../../common/ChannelNames.js";

@Prepare.authorize
export default class extends Page {

    @Query("metricGroupID")
    metricGroupID: number;

    @Query("serverGroup")
    serverGroup: string;

    @Query("serverID")
    serverID: string;

    @Query("container")
    container: string;

    @Inject
    pgEvents: PgEvents;

    @Inject
    db: KoshDbContext;

    async run() {

        this.request.socket.setNoDelay(true);

        return Content.eventSourceResult(this.listenIterable());
    }

    async * listenIterable() {
        const g = ChannelNames.stats(this);
        for await(const msg of this.pgEvents.listenIterable(g, { signal: this.signal })) {

            const metricItemID =  msg.payload;
            const cmd = await this.db.metricItems
                .withKeys({ metricItemID })
                .select();

            yield {data: cmd };
        }
    }

}