import { IEntityQuery } from "@entity-access/entity-access/dist/model/IFilterWithParameter.js";
import ContainerMetric from "../entities/ContainerMetric.js";
import AuthenticatedEvents from "./AuthenticatedEvents.js";

export default class ContainerMetricEvents extends AuthenticatedEvents<ContainerMetric> {

    filter(query: IEntityQuery<ContainerMetric>) {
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