import { IEntityQuery } from "@entity-access/entity-access/dist/model/IFilterWithParameter.js";
import ServerCommand from "../entities/ServerCommand.js";
import AuthenticatedEvents from "./AuthenticatedEvents.js";
import ChangeEntry from "@entity-access/entity-access/dist/model/changes/ChangeEntry.js";
import Inject from "@entity-access/entity-access/dist/di/di.js";
import PgEvents from "../../services/messaging/PgEvents.js";

export default class ServerCommandEvents extends AuthenticatedEvents<ServerCommand> {

    @Inject
    pgEvents: PgEvents;

    filter(query: IEntityQuery<ServerCommand>) {
        if(!this.verify) {
            return query;
        }
        if(this.sessionUser.isAdmin) {
            return query;
        }
        return query
            .where(this.sessionUser,
                (x, p) =>
                    x.server.metricGroup.metricUsers.some(
                        (u) =>
                            u.userID === p.userID));
    }

    async afterInsert(entity: ServerCommand, entry: ChangeEntry<ServerCommand>) {
        const key = `command-${entity.metricGroupID}-${entity.serverID}`;
        await this.pgEvents.emit(key, entity.commandID)
    }
}