import { fileURLToPath } from "node:url";
import TestContext from "../core/TestContext.js";
import assert from "node:assert";
import { appendFile } from "node:fs/promises";
import { spawnPromise } from "../../common/spawnPromise.js";
import { SpawnOptionsWithoutStdio } from "node:child_process";
import Range from "../../common/Range.js";
import { assertFilesAreEqual } from "../core/assertFilesEqual.js";
import { styleText } from "node:util";

export default async function() {

    using context = await TestContext.create();

    const bucket = context.config.bucket.name;

    const filePath = fileURLToPath(import.meta.url);

    const options = {
        env: {
            AWS_ACCESS_KEY_ID: context.config.accessKey.toString(),
            AWS_SECRET_ACCESS_KEY: context.config.secretAccessKey,
            AWS_DEFAULT_REGION: "us-east-1",
            AWS_ENDPOINT_URL_S3: `http://localhost:8080/api/s3/${context.config.namespace.name}`
        }
    } as SpawnOptionsWithoutStdio;

    await assertRun("aws", ["s3", "cp", filePath, `s3://${bucket}/b1/file.txt`], options)

    const copyPath = filePath + ".txt";

    await assertRun("aws", ["s3", "cp", `s3://${bucket}/b1/file.txt`, copyPath], options);

    await assertFilesAreEqual(filePath, copyPath);

    await assertRun("aws", ["s3", "sync", `s3://${bucket}/b1`, "/tmp/b1"], options);

    await assertFilesAreEqual(filePath, "/tmp/b1/file.txt");

    const largeFilePath = "/tmp/large-file.jpg";

    // create large file
    const buf = Buffer.from(Array.from(Range.range(0, 0xFFFF)));
    for(const _ of Range.range(0,0xA0)) {
        await appendFile(largeFilePath, buf);
    }

    await assertRun("aws", ["configure", "set", "default.s3.multipart_threshold", "5MB"]);
    await assertRun("aws", ["configure", "set", "default.s3.multipart_chunksize", "5MB"]);

    await assertRun("aws", ["s3", "cp", largeFilePath, `s3://${bucket}/b1/large-file.jpg`], options)
    await assertRun("aws", ["s3", "cp", `s3://${bucket}/b1/large-file.jpg`, largeFilePath + "2"], options)

    await assertFilesAreEqual(largeFilePath, largeFilePath + "2");

    await assertRun("aws", ["s3", "cp", `s3://${bucket}/b1/large-file.jpg`, `s3://${bucket}/b1/large-file-2.jpg`], options)

    await assertRun("aws", ["s3", "cp", `s3://${bucket}/b1/large-file-2.jpg`, largeFilePath + "3"], options)

    await assertFilesAreEqual(largeFilePath, largeFilePath + "3");

}

async function assertRun(cmd: string, args: string[], options?: SpawnOptionsWithoutStdio) {
    const { status, all } = await spawnPromise(cmd, args, options);
    assert(!status, all );
    console.log(styleText("green", `${cmd} ${args.join(" ")} succeeded`));
}