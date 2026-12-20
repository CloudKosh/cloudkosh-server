import { IEntityQuery } from "@entity-access/entity-access/dist/model/IFilterWithParameter.js";
import ServerMetric from "../entities/ServerMetric.js";
import AuthenticatedEvents from "./AuthenticatedEvents.js";

export default class ServerMetricEvents extends AuthenticatedEvents<ServerMetric> {

    filter(query: IEntityQuery<ServerMetric>) {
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