import { IEntityQuery } from "@entity-access/entity-access/dist/model/IFilterWithParameter.js";
import MetricGroup from "../entities/MetricGroup.js";
import AuthenticatedEvents from "./AuthenticatedEvents.js";

export default class MetricGroupEvents extends AuthenticatedEvents<MetricGroup> {

    filter(query: IEntityQuery<MetricGroup>) {
        if(!this.verify) {
            return query;
        }

        if(this.sessionUser.isAdmin) {
            return query;
        }

        return query.where(this.sessionUser, (x, p) => x.metricUsers.some((u) => u.userID === p.userID));
    }
}