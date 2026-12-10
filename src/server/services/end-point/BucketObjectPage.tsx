import Content from "@entity-access/server-pages/dist/Content.js";
import BucketPage from "./BucketPage.js";

export default abstract class BucketObjectPage extends BucketPage {

    get key() {
        if(this.childPath.length) {
            return this.first + "/" + this.childPath.join("/");
        }
        return this.first;
    }

    async invokeBucketAsync() {
        const path = this.key;
        this.objectPath = path;
        const { bucketID } = this.resolvedBucket;
        this.resolvedObject = await this.db.bucketFiles.withKeys({ bucketID, path }).select();
        return await this.invokeObjectAsync();
    }

    abstract invokeObjectAsync(): Promise<Content>;

}