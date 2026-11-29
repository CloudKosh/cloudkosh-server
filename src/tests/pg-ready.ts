import { spawnSync } from "node:child_process";
import { globalEnv } from "../globalEnv.js";
import sleep from "../common/sleep.js";
import { spawnPromise } from "../common/spawnPromise.js";

    for(;;) {
        try {
            const { all } = await spawnPromise("/usr/bin/psql", [
                "-h", globalEnv.db.host ,
                "-U", globalEnv.db.user,
                "-c", `SELECT CASE WHEN pg_is_in_recovery() THEN 'RECOVERING' ELSE 'READY' END;`
            ], {
                env: {
                    PGHOST: globalEnv.db.host,
                    PGPASSWORD: globalEnv.db.password
                },
            });
            if(all.includes("READY")) {
                break;
            }
        } catch (error) {
            // do nothing...
            console.error(error);     
        }

        console.log("postgres not ready yet");
        
        await sleep(5*1000);
    }