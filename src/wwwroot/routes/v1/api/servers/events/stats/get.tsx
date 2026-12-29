import { Query } from "@entity-access/server-pages/dist/core/Query.js";
import { Prepare } from "@entity-access/server-pages/dist/decorators/Prepare.js";
import Page from "@entity-access/server-pages/dist/Page.js";
import Inject from "@entity-access/entity-access/dist/di/di.js";
import Content from "@entity-access/server-pages/dist/Content.js";
import { Readable } from "node:stream";
import KoshDbContext from "../../../../../../../server/model/KoshDbContext.js";
import PgEvents from "../../../../../../../server/services/messaging/PgEvents.js";

@Prepare.authorize
export default class extends Page {

    @Query("metricGroupID")
    metricGroupID: number;

    @Query("serverGroup")
    serverGroup: string;

    @Query("serverID")
    serverID: string;

    @Query("containerID")
    containerID: string;

    @Inject
    pgEvents: PgEvents;

    @Inject
    db: KoshDbContext;

    async run() {

        this.request.socket.setNoDelay(true);

        const { containerID } = this;

        const g =  containerID
            ? `stats-${this.metricGroupID}-${this.serverID}-${containerID}`
            : `stats-${this.metricGroupID}-${this.serverID}`;

        return Content.readable(Readable.from(this.listenIterable(g)), { status: 200 });
    }

    async * listenIterable(g: string) {
        for await(const msg of this.pgEvents.listenIterable(g, { signal: this.signal })) {

            const metricItemID =  msg.payload;
            const cmd = await this.db.metricItems
                .withKeys({ metricItemID })
                .select();

            yield JSON.stringify(cmd) + "\r\n";
        }
    }

}