import Inject, { RegisterScoped } from "@entity-access/entity-access/dist/di/di.js";
import KoshDbContext from "../../model/KoshDbContext.js";
import { parse } from "node:path";

@RegisterScoped
export default class BucketFolderService {

    @Inject db?: KoshDbContext;

    async create({ bucketID, name }: { bucketID, name: string }) {

        // we need to recursively create every parent path first...
        let parentID = null;

        if(name.includes("/")) {
            const { dir, base } = parse(name);
            name = base;
            const parent = await this.create({ bucketID, name: dir});
            parentID = parent.folderID;            
        }

        const key = {
            bucketID,
            name,
            parentID
        };

        return this.db.bucketFolders
            .withKeys(key)
            .selectOrInsert({
                bucketID,
                name,
                parentID
            })

    }

}