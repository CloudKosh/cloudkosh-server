import { globalEnv } from "../../globalEnv.js";
import { globalServices } from "../../globalServices.js";
import FileLock from "@entity-access/server-pages/dist/core/FileLock.js";
import KoshDbContext from "../model/KoshDbContext.js";
import WorkflowStorage from "@entity-access/entity-access/dist/workflows/WorkflowStorage.js";

export default async function seed() {
    using scope = globalServices.createScope();

    // making sure multiple workers don't interfere
    using _ = await FileLock.lock(`seed-lock-${globalEnv.serverID}.lock`);

    const db = scope.resolve(KoshDbContext);

    const { version } = globalEnv;

    const ws = scope.resolve(WorkflowStorage);
    await ws.seed(version);

    await db.connection.ensureDatabase();
    const migrated = await db.connection.automaticMigrations(db).migrate({
        version,
        name: "main"
    });

    await db.users.withKeys({
        emailAddress: globalEnv.adminEmail,
        roles: "Administrator",
        status: "active"
    }).selectOrInsert();

    if (!migrated) {
        return;
    }

}