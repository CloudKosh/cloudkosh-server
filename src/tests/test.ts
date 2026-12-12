import { readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const folder = fileURLToPath(import.meta.resolve("./cases"));

for(const file of readdirSync(folder, { withFileTypes: true, recursive: true })) {
    if(file.isDirectory()) {
        continue;
    }

    if(file.name.endsWith(".test.js")) {
        const script = join(file.parentPath, file.name);
        const all = await import(script);

        if(typeof all.default === "function") {
            await all.default();
        }
    }
}

process.exit(0);
