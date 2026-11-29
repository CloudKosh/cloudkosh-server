import { globalEnv } from "../globalEnv.js";
import sleep from "../common/sleep.js";
import { Client } from "pg";

for(;;) {
    try {
        const c = new Client({
            host: globalEnv.db.host,
            user: globalEnv.db.user,
            password: globalEnv.db.password
        });
        await c.connect();
        const r = await c.query(`SELECT (CASE WHEN pg_is_in_recovery() THEN 'RECOVERING' ELSE 'READY' END) as "isReady";`);
        const text = r.rows?.[0]?.isReady;
        if(text ==="READY") {
            break;
        }
        console.log(`Postgres not ready yet ${text}`);
    } catch (error) {
        // do nothing...
        console.error(error);     
    }
    
    await sleep(5*1000);
}