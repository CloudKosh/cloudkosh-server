import { Prepare } from "@entity-access/server-pages/dist/decorators/Prepare.js";
import Page from "@entity-access/server-pages/dist/Page.js";

@Prepare.authorize
export default class extends Page {

    run() {
        return this.notFound();
    }

}