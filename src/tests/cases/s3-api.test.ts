import { fileURLToPath } from "node:url";
import TestContext from "../core/TestContext.js";
import assert from "node:assert";
import { readFile } from "node:fs/promises";
import { spawnPromise } from "../../common/spawnPromise.js";
import { SpawnOptionsWithoutStdio } from "node:child_process";

export default async function() {

    using context = await TestContext.create();

    const bucket = context.config.bucket.name;

    const filePath = fileURLToPath(import.meta.url);

    const originalFileContent = await readFile(filePath, "utf-8");

    await assertRun("apk", [ "add", "aws-cli"]);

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

    const downloadedContent = await readFile(copyPath, "utf-8");

    assert.equal(originalFileContent, downloadedContent);

    await assertRun("aws", ["s3", "sync", `s3://${bucket}/b1/file.txt`, "/tmp/b1", "*"], options);

}

async function assertRun(cmd: string, args: string[], options?: SpawnOptionsWithoutStdio) {
    const { status, all } = await spawnPromise(cmd, args, options);
    assert(!status, all );
}