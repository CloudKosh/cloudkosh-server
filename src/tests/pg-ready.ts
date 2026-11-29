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
                    PGHOST: globalEnv.db.host,
                    PGPASSWORD: globalEnv.db.password
                },
                encoding: "utf-8",
            });
            const text = r.stdout + "\n" + r.stderr;
            console.log(text);
            if(text.includes("READY")) {
                break;
            }
        } catch (error) {
            // do nothing...
            console.error(error);     
        }

        console.log("postgres not ready yet");
        
        await sleep(5*1000);
    }