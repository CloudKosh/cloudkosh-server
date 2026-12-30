import Inject from "@entity-access/entity-access/dist/di/di.js";
import { Query } from "@entity-access/server-pages/dist/core/Query.js";
import { Prepare } from "@entity-access/server-pages/dist/decorators/Prepare.js";
import Page from "@entity-access/server-pages/dist/Page.js";
import KoshDbContext from "../../../../../../server/model/KoshDbContext.js";
import DateTime from "@entity-access/entity-access/dist/types/DateTime.js";
import PgEvents from "../../../../../../server/services/messaging/PgEvents.js";
import { ChannelNames } from "../../../../../../common/ChannelNames.js";

@Prepare.authorize
@Prepare.parseJsonBody
export default class extends Page {

    @Query("serverGroup")
    serverGroup: string;

    @Query("serverID")
    serverID: string;

    @Query("hostName")
    hostName: string;

    @Query("metricGroupID")
    metricGroupID: number;

    @Inject
    private db: KoshDbContext;

    @Inject
    private pgEvents: PgEvents;
    
    async run() {
        const { serverGroup, serverID, metricGroupID, hostName } = this;

        const { 
            container,
            containerID,
            status,
            time,
            cpu,
            memory,
            nCpu,
            memoryUsed,
            memoryLimit,
            state,
            storage,
            created,
            started
        } = this.body;

        const metricItemID = await this.db.metricItems.statements.insert({
            serverGroup,
            serverID,
            metricGroupID,
            hostName,
            container,
            containerID,
            cpu,
            memory,
            memoryUsed,
            memoryLimit,
            nCpu,
            serverIP: this.request.remoteIPAddress,
            state,
            status,
            storage,
            time
        });

        await this.pgEvents.emitOn(this.db.connection, ChannelNames.stats({ metricGroupID, serverID }), metricItemID);

        const dateUpdated = DateTime.now;

        await this.db.serverMetrics.withKeys({
            metricGroupID,
            serverID,
        }).updateOrInsert({
            cpu,
            memory,
            memoryUsed,
            memoryLimit,
            dateUpdated,
            status
        })

        if(container) {

            if(started || created) {
                await this.db.containerMetrics.withKeys({
                    metricGroupID,
                    container,
                    serverID,
                }).updateOrInsert({
                    cpu,
                    memory,
                    memoryUsed,
                    memoryLimit,
                    dateUpdated,
                    created,
                    started,
                    status
                })
            }else {

                await this.db.containerMetrics.withKeys({
                    metricGroupID,
                    container,
                    serverID,
                }).updateOrInsert({
                    cpu,
                    memory,
                    memoryUsed,
                    memoryLimit,
                    dateUpdated,
                    status
                })
            }
            // await this.pgEvents.emitOn(this.db.connection, ChannelNames.stats({ metricGroupID, serverID, containerID }), metricItemID);
        }

        return this.json({ success: true });
    }
}