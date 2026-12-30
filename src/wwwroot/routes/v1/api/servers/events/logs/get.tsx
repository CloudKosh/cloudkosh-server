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

    @Query.asNumber("size")
    size: number = 200;

    @Query.asBoolean("watch")
    watch = true;

    @Inject
    pgEvents: PgEvents;

    @Inject
    db: KoshDbContext;

    async run() {

        this.request.socket.setNoDelay(true);

        return Content.eventSourceResult(this.listenIterable());
    }

    async * listenIterable() {

        const { metricGroupID, serverID, container } = this;

        const g = ChannelNames.log({
            metricGroupID,
            serverID,
            container
        });


        let q = this.db.logItems.filtered("read").where({ metricGroupID }, (x, p) => x.metricGroupID === p.metricGroupID);

        if(serverID) {
            q = q.where({ serverID }, (x, p) => x.serverID === p.serverID);
        }

        if(container) {
            q = q.where({ container }, (x, p) => x.container === p.container);
        }

        const listen = this.watch
            ? this.pgEvents.listenIterable(g, { signal: this.signal })
            : void 0;

        let items = await q.orderByDescending((x) => x.logItemID).limit(this.size).toArray();

        items = items.reverse();

        let set = new Set();

        for(const item of items) {
            yield { data: item };
            set.add(item.logItemID);
        }

        if(!listen) {
            return;
        }

        for await(const msg of listen) {

            const logItemID =  msg.payload;
            if(set?.has(logItemID)) {
                continue;
            }
            set = null;
            const cmd = await this.db.logItems
                .withKeys({ logItemID })
                .select();

            yield { data: cmd };
        }

        console.log(`Logs EventSource closed`);
    }

}