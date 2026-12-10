import BucketPage from "../../../../../../server/services/end-point/BucketPage.js";

export default class extends BucketPage {

    async invokeBucketAsync() {
        return this.notFound();
    }
}