import Column from "@entity-access/entity-access/dist/decorators/Column.js";
import { RelateTo } from "@entity-access/entity-access/dist/decorators/Relate.js";
import Table from "@entity-access/entity-access/dist/decorators/Table.js";
import User from "./User.js";
import MetricGroup from "./MetricGroup.js";

@Table("MetricGroupUsers")
export default class MetricGroupUser {

    @Column({ dataType:"BigInt", key: true })
    @RelateTo(User, {
        property: (x) => x.user,
        inverseProperty: (x) => x.metricUsers
    })
    userID: number;

    @Column({ dataType:"BigInt", key: true })
    @RelateTo(MetricGroup, {
        property: (x) => x.metricGroup,
        inverseProperty: (x) => x.metricUsers
    })
    metricGroupID: number;

    @Column( {dataType: "Char", length: 200, nullable: true })
    roles: string;

    user: User;
    metricGroup: MetricGroup;
}