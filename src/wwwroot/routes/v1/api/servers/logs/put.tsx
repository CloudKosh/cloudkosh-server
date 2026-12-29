import Inject from "@entity-access/entity-access/dist/di/di.js";
import { Query } from "@entity-access/server-pages/dist/core/Query.js";
import { Prepare } from "@entity-access/server-pages/dist/decorators/Prepare.js";
import Page from "@entity-access/server-pages/dist/Page.js";
import KoshDbContext from "../../../../../../server/model/KoshDbContext.js";
import LogItem from "../../../../../../server/model/entities/LogItem.js";
import ServerLogger from "@entity-access/server-pages/dist/core/ServerLogger.js";
import PgEvents from "../../../../../../server/services/messaging/PgEvents.js";
import { ChannelNames } from "../../../../../../common/ChannelNames.js";

@Prepare.authorize
@Prepare.parseJsonBody
export default class extends Page {

    @Query("serverGroup")
    serverGroup: string;

    @Query("serverID")
    serverID: string;

    @Query("hostName")
    hostName: string;

    @Query("metricGroupID")
    metricGroupID: number;

    @Inject
    private db: KoshDbContext;

    @Inject
    pgEvents: PgEvents;

    async run() {

        const { metricGroupID, serverID } = this;


        // process lines...
        const items = this.parse();

        for(const item of items) {
            try {
                const { containerID } = item;
                const { logItemID } = await this.db.logItems.statements.insert(item);

                await this.pgEvents.emitOn(this.db.connection, ChannelNames.log({ metricGroupID, serverID, containerID }), logItemID);
                await this.pgEvents.emitOn(this.db.connection, ChannelNames.log({ metricGroupID }), logItemID);

            } catch (error) {
                ServerLogger.error(error);
            }
        }

        return this.json({ success: true });
    }

    *parse(): Iterable<Partial<LogItem>> {
        const { serverGroup, serverID, metricGroupID, hostName } = this;
        let lines = this.body.lines;

        if(!lines) {
            return;            
        }

        const { containerID, container, type, time } = this.body;

        if(!Array.isArray(lines)) {
            lines = lines.split("\n");
        }

        let r: Partial<LogItem>;

        // multiple consecutive non json lines are grouped together

        for(const line of lines) {

            let parsedJson = this.parseJson(line);
            if(!parsedJson) {
                // this isn't a json..
                if(r) {
                    r.lines += `\n${line}`;
                    continue;
                }
                r = {
                    serverGroup,
                    serverID,
                    metricGroupID,
                    hostName,
                    serverIP: this.request.remoteIPAddress,
                    containerID,
                    container,
                    type,
                    time,
                    lines: line
                };
                continue;
            }

            if(r) {
                yield r;
                r = void 0;
            }

            yield {
                ... parsedJson,
                serverGroup,
                serverID,
                metricGroupID,
                hostName,
                lines: line,
                containerID,
                container,
                type,
                time,
                serverIP: this.request.remoteIPAddress,
            };
        }

        if(r) {
            yield r;
        }
    }

    parseJson(line: string) {
        const s = line.trim();
        const c = s.charCodeAt(0);

        const maybeJson =
        c === 123 || // {
        c === 91  || // [
        c === 34  || // "
        (c >= 48 && c <= 57) || // 0-9
        c === 45  || // -
        s === "true" ||
        s === "false" ||
        s === "null";
        if(!maybeJson) {
            return;
        }

        try {
            return JSON.parse(s);
        } catch {
            return line;
        }
    }
}