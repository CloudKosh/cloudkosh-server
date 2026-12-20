import Inject from "@entity-access/entity-access/dist/di/di.js";
import { Query } from "@entity-access/server-pages/dist/core/Query.js";
import { Prepare } from "@entity-access/server-pages/dist/decorators/Prepare.js";
import Page from "@entity-access/server-pages/dist/Page.js";
import KoshDbContext from "../../../../../../server/model/KoshDbContext.js";
import DateTime from "@entity-access/entity-access/dist/types/DateTime.js";

@Prepare.authorize
@Prepare.parseJsonBody
export default class extends Page {

    @Query("serverGroup")
    serverGroup: string;

    @Query("serverID")
    serverID: string;

    @Query("hostName")
    hostName: string;

    @Query("namespaceID")
    namespaceID: number;

    @Inject
    private db: KoshDbContext;
    
    async run() {
        const { serverGroup, serverID, namespaceID, hostName } = this;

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
            storage
        } = this.body;

        await this.db.metricItems.statements.insert({
            serverGroup,
            serverID,
            namespaceID,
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

        const dateUpdated = DateTime.now;

        await this.db.serverMetrics.withKeys({
            namespaceID,
            serverHost: hostName ?? serverID,
        }).updateOrInsert({
            cpu,
            memory,
            memoryUsed,
            memoryLimit,
            dateUpdated,
            status
        })

        if(container) {
            await this.db.containerMetrics.withKeys({
                namespaceID,
                container,
                serverHost: hostName ?? serverID,
            }).updateOrInsert({
                cpu,
                memory,
                memoryUsed,
                memoryLimit,
                dateUpdated,
                status
            })
        }

        return this.json({ success: true });
    }
}