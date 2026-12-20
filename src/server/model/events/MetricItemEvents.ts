import { IEntityQuery } from "@entity-access/entity-access/dist/model/IFilterWithParameter.js";
import MetricItem from "../entities/MetricItem.js";
import AuthenticatedEvents from "./AuthenticatedEvents.js";

export default class MetricItemEvents extends AuthenticatedEvents<MetricItem> {

    filter(query: IEntityQuery<MetricItem>) {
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