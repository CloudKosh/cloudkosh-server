import Inject, { RegisterScoped } from "@entity-access/entity-access/dist/di/di.js";
import { LocalFile } from "@entity-access/server-pages/dist/core/LocalFile.js";
import DiskCacheService from "./DiskCacheService.js";

@RegisterScoped
export default class TempFileService implements Disposable {

    @Inject
    private diskCache: DiskCacheService;

    private files: LocalFile[] = [];

    createTempFile(name = "file.dat") {
        const f = this.diskCache.tmp.createTempFile(name);
        this.files.push(f);
        return f;
    }

    async download(url: string) {
        const file = await this.diskCache.download(url);
        this.files.push(file);
        return file;
    }

    [Symbol.dispose]() {
        for(const file of this.files) {
            try {
                file[Symbol.asyncDispose]()?.catch(console.error);
            } catch (error) {
                console.error(error);
            }
        }
    }

}