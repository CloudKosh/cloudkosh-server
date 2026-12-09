import Inject from "@entity-access/entity-access/dist/di/di.js";
import Page from "@entity-access/server-pages/dist/Page.js";
import KoshDbContext from "../../../../../../../server/model/KoshDbContext.js";

export default class extends Page {

    @Inject db?: KoshDbContext;

    async run() {
        return this.notFound();
    }
}