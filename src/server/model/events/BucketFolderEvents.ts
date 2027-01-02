import { IEntityQuery } from "@entity-access/entity-access/dist/model/IFilterWithParameter.js";
import BucketFolder from "../entities/BucketFolder.js";
import AuthenticatedEvents from "./AuthenticatedEvents.js";

export default class BucketFolderEvents extends AuthenticatedEvents<BucketFolder> {

    filter(query: IEntityQuery<BucketFolder>) {
        if(!this.verify) {
            return query;
        }
        this.sessionUser.ensureLoggedIn();
        if(this.sessionUser.isAdmin) {
            return query;
        }
        return query
            .where(this.sessionUser,
                (x, p) =>
                    x.bucket.namespace.namespaceUsers.some(
                        (u) =>
                            u.userID === p.userID));
    }

    override includeFilter(query: IEntityQuery<BucketFolder>, type?: any, key?: string) {
        return query;
    }

}