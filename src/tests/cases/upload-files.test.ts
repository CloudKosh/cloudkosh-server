import { fileURLToPath } from "node:url";
import TestContext from "../core/TestContext.js";
import { strictEqual } from "node:assert";
import { readFile } from "node:fs/promises";

export default async function() {

    using context = await TestContext.create();

    const client = await context.createClient();

    const filePath = fileURLToPath(import.meta.url);

    await client.uploadFile("f1", filePath);

    const blob = await client.download("f1");

    const t = await blob.text();


    strictEqual(await readFile(filePath, "utf-8"), t);

    console.log(`Files are equal`);

}