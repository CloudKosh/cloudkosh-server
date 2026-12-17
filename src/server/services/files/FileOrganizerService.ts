import Inject, { RegisterSingleton } from "@entity-access/entity-access/dist/di/di.js";
import DiskCacheService from "../cache/DiskCacheService.js";
import { LocalFile } from "@entity-access/server-pages/dist/core/LocalFile.js";
import { randomUUID } from "node:crypto";
import EntityAccessError from "@entity-access/entity-access/dist/common/EntityAccessError.js";

export const maxFileSize = 256*1024*1024;

@RegisterSingleton
export default class FileOrganizerService {

    @Inject diskCache: DiskCacheService;

    async reorganize(files: LocalFile[]): Promise<LocalFile[]> {
        const nonEmptyFiles = files.filter((f) => f.contentSize > 0);
        if (nonEmptyFiles.length === 0) {
            throw new EntityAccessError(`Cannot reorganize files with no content`);
        }

        const isAlreadyValid = nonEmptyFiles.every((x, i) =>
            i === nonEmptyFiles.length - 1
                ? x.contentSize <= maxFileSize
                : x.contentSize === maxFileSize
        );
        if (isAlreadyValid) {
            return nonEmptyFiles;
        }

        const result: LocalFile[] = [];
        let current: LocalFile | undefined;
        let currentSize = 0;

        const createNewFile = () => {
            current = this.diskCache.createTempFile(randomUUID());
            currentSize = 0;
            result.push(current);
        };

        for (const file of nonEmptyFiles) {
            for await (const buf of file.readBuffers(64 * 1024)) {
                let buffer = buf;
                while (buffer.length > 0) {
                    if (!current || currentSize >= maxFileSize) {
                        createNewFile();
                    }

                    const freeSpace = maxFileSize - currentSize;
                    const toWrite = Math.min(freeSpace, buffer.length);

                    await current!.append(buffer.subarray(0, toWrite));
                    currentSize += toWrite;
                    buffer = buffer.subarray(toWrite);
                }
            }
        }

        return result;
    }

}
