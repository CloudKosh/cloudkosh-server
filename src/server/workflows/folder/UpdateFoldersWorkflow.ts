import Inject from "@entity-access/entity-access/dist/di/di.js";
import Workflow, { UniqueActivity } from "@entity-access/entity-access/dist/workflows/Workflow.js";
import WorkflowContext from "@entity-access/entity-access/dist/workflows/WorkflowContext.js";
import KoshDbContext from "../../model/KoshDbContext.js";
import BucketFolderService from "../../services/files/BucketFolderService.js";
import { parse } from "node:path";

export default class UpdateFoldersWorkflow extends Workflow<number> {

    static queue(wc: WorkflowContext) {
        return wc.queue(UpdateFoldersWorkflow,0, {
            id: `update-folders`
        })
    }

    async run() {
        let start = 0;
        for(;;) {
            start = await this.updateFolder(start);
            if(!BigInt(start)) {
                break;
            }
        }
    }

    @UniqueActivity
    async updateFolder(
        start: number,
        @Inject db?: KoshDbContext,
        @Inject bfs?: BucketFolderService
    ) {

        const q = db.bucketFiles.where((x) => x.depth > 1 && x.bucketFolderID === null);

        for await(const files of q.pages(start)) {
            for(const { bucketID, bucketFileID, path } of files) {
                start = bucketFileID;
                const { dir } = parse(path);
                const folder = await bfs.create({ bucketID, name: dir });
                await db.bucketFiles.withKeys({ bucketFileID }).update({ bucketFolderID: folder.folderID });
            }
        }
        return start;
    }



}