import Inject, { RegisterSingleton } from "@entity-access/entity-access/dist/di/di.js";
import DiskCacheService from "../cache/DiskCacheService.js";
import { LocalFile } from "@entity-access/server-pages/dist/core/LocalFile.js";
import { randomUUID } from "node:crypto";

export const maxFileSize = 256*1024*1024;

@RegisterSingleton
export default class FileOrganizerService {

    @Inject diskCache: DiskCacheService;

    async reorganize(files: LocalFile[]) {
        // if(files.length===1 && files[0].contentSize <= maxFileSize) {
        //     return files;
        // }

        const isAlreadyValid = files.every((x, i) =>
            i === files.length - 1
                ? x.contentSize > 0 && x.contentSize <= maxFileSize
                : x.contentSize === maxFileSize
        );
        if (isAlreadyValid) {
            return files;
        }

        const result = [] as LocalFile[];
        let current: LocalFile;
        const createNewFile = () => {
            current = this.diskCache.createTempFile(randomUUID());
            result.push(current);
        };
        createNewFile();
        for(const file of files) {
            for await(const buf of file.readBuffers(64*1024)) {
                let buffer = buf;
                for(;;) {
                    const freeSpace = maxFileSize - current.contentSize;
                    if(freeSpace === 0) {
                        createNewFile();
                        continue;
                    }
                    if(freeSpace >= buffer.length) {
                        await current.append(buffer);
                        break;
                    }
                    await current.append(buffer.subarray(0, freeSpace));
                    buffer = buffer.subarray(freeSpace);
                    if(!buffer.length) {
                        break;
                    }
                }
            }
        }
        return result;
    }

}
