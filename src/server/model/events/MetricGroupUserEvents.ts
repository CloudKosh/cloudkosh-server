import { IEntityQuery } from "@entity-access/entity-access/dist/model/IFilterWithParameter.js";
import MetricGroupUser from "../entities/MetricGroupUser.js";
import AuthenticatedEvents from "./AuthenticatedEvents.js";

export default class MetricGroupUserEvents extends AuthenticatedEvents<MetricGroupUser> {

    filter(query: IEntityQuery<MetricGroupUser>) {
        if(!this.verify) {
            return query;
        }

        if(this.sessionUser.isAdmin) {
            return query;
        }

        return query.where(this.sessionUser, (x, p) => x.userID === p.userID);
    }
}