import { Route } from "@entity-access/server-pages/dist/core/Route.js";
import { Prepare } from "@entity-access/server-pages/dist/decorators/Prepare.js";
import Page from "@entity-access/server-pages/dist/Page.js";

@Prepare.authorize
@Prepare.parseJsonBody
export default class extends Page {

    @Route("serverID")
    serverID;

    async run() {
        return this.notFound();
    }
}