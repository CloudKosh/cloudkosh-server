import Inject from "@entity-access/entity-access/dist/di/di.js";
import { Query } from "@entity-access/server-pages/dist/core/Query.js";
import { Prepare } from "@entity-access/server-pages/dist/decorators/Prepare.js";
import Page from "@entity-access/server-pages/dist/Page.js";
import KoshDbContext from "../../../../../../server/model/KoshDbContext.js";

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
            appName,
            appServerID,
            action,
            at,
            container,
            containerID,
            details,
            error,
            ipAddress,
            lines,
            status,
            time,
            title,
            type,
            url,
            userAgent,            
        } = this.body;

        await this.db.logItems.statements.insert({
            serverGroup,
            serverID,
            namespaceID,
            hostName,
            ipAddress,
            appName,
            appServerID,
            action,
            at,
            container,
            containerID,
            details,
            error,
            lines,
            status,
            time,
            title,
            type,
            url,
            userAgent,
            serverIP: this.request.remoteIPAddress
        });

        return this.json({ success: true });
    }
}