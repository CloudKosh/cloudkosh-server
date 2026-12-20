import { IEntityQuery } from "@entity-access/entity-access/dist/model/IFilterWithParameter.js";
import LogItem from "../entities/LogItem.js";
import AuthenticatedEvents from "./AuthenticatedEvents.js";

export default class LogItemEvents extends AuthenticatedEvents<LogItem> {

    filter(query: IEntityQuery<LogItem>) {
        if(!this.verify) {
            return query;
        }
        if(this.sessionUser.isAdmin) {
            return query;
        }
        return query
            .where(this.sessionUser,
                (x, p) =>
                    x.namespace.namespaceUsers.some(
                        (u) =>
                            u.userID === p.userID));
    }
}