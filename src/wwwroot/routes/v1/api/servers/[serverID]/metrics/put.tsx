import { Prepare } from "@entity-access/server-pages/dist/decorators/Prepare.js";
import Page from "@entity-access/server-pages/dist/Page.js";

@Prepare.authorize
@Prepare.parseJsonBody
export default class extends Page {

    async run() {
        return this.notFound();
    }
}