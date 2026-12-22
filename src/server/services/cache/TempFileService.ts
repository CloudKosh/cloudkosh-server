import Inject, { RegisterScoped } from "@entity-access/entity-access/dist/di/di.js";
import { LocalFile } from "@entity-access/server-pages/dist/core/LocalFile.js";
import DiskCacheService from "./DiskCacheService.js";

@RegisterScoped
export default class TempFileService implements Disposable {

    @Inject
    private diskCache: DiskCacheService;

    private files = new Set<LocalFile>();

    createTempFile(name = "file.dat") {
        const f = this.diskCache.tmp.createTempFile(name);
        this.files.add(f);
        f[Symbol.dispose] = () => {
            f[Symbol.asyncDispose]().catch(console.error);
            this.files.delete(f);
        }
        return f as LocalFile & Disposable;
    }

    async createDisposableFile(name = "file.dat") {
        const f = await this.diskCache.tmp.createDisposableTempFile(name);
        this.files.add(f);
        f[Symbol.dispose] = () => {
            f[Symbol.asyncDispose]().catch(console.error);
            this.files.delete(f);
        }
        return f as LocalFile & Disposable;
    }

    async download(url: string) {
        const file = await this.diskCache.download(url);
        this.files.add(file);
        file[Symbol.dispose] = () => {
            file[Symbol.asyncDispose]().catch(console.error);
            this.files.delete(file);
        }
        return file;
    }

    [Symbol.dispose]() {
        for(const file of this.files) {
            try {
                file[Symbol.dispose]();
            } catch (error) {
                console.error(error);
            }
        }
    }

}