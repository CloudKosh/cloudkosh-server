import Inject from "@entity-access/entity-access/dist/di/di.js";
import KoshDbContext from "../../../../../../../server/model/KoshDbContext.js";
import BucketObjectPage from "../../../../../../../server/services/end-point/BucketObjectPage.js";

export default class extends BucketObjectPage {

    @Inject db?: KoshDbContext;

    async invokeAsync() {
        return this.notFound();
    }
}
