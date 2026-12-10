import { Route } from "@entity-access/server-pages/dist/core/Route.js";
import Page from "@entity-access/server-pages/dist/Page.js";

export default abstract class BucketObjectPage extends Page {

    @Route
    first: string;

    get key() {
        if(this.childPath?.length) {
            return this.first + "/" + this.childPath.join("/");
        }
        return this.first;
    }

}