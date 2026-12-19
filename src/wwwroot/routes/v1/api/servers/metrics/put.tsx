import { Query } from "@entity-access/server-pages/dist/core/Query.js";
import { Prepare } from "@entity-access/server-pages/dist/decorators/Prepare.js";
import Page from "@entity-access/server-pages/dist/Page.js";

@Prepare.authorize
@Prepare.parseJsonBody
export default class extends Page {

    @Query("serverGroup")
    serverGroup: string;

    @Query("serverID")
    serverID: string;

    @Query("hostName")
    hostName: string;

    async run() {
        return this.notFound();
    }
}