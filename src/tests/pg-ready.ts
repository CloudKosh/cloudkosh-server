import { spawnSync } from "node:child_process";
import { globalEnv } from "../globalEnv.js";
import sleep from "../common/sleep.js";

    for(;;) {
        try {
            const r = spawnSync("/usr/bin/psql", [
                "-h", globalEnv.db.host ,
                "-U", globalEnv.db.user,
                "-c", `SELECT CASE WHEN pg_is_in_recovery() THEN 'RECOVERING' ELSE 'READY' END;`
            ], {
                env: {
                    PGPASSWORD: globalEnv.db.password
                },
            });
            if(r.output.join("\n").includes("READY")) {
                break;
            }
        } catch {
            // do nothing...     
        }

        console.log("postgres not ready yet");
        
        await sleep(5*1000);
    }