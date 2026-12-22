import CheckConstraint from "@entity-access/entity-access/dist/decorators/CheckConstraint.js";
import Column from "@entity-access/entity-access/dist/decorators/Column.js";
import Index from "@entity-access/entity-access/dist/decorators/Index.js";
import Table from "@entity-access/entity-access/dist/decorators/Table.js";
import Sql from "@entity-access/entity-access/dist/sql/Sql.js";
import type MetricGroupUser from "./MetricGroupUser.js";
import type ServerMetric from "./ServerMetric.js";
import type ContainerMetric from "./ContainerMetric.js";
import type LogItem from "./LogItem.js";
import type MetricItem from "./MetricItem.js";

@Table("MetricGroups")
@Index({
    name: "IX_MetricGroup_UniqueName",
    columns: [
        { name: (x) => x.name , descending: false }
    ],
    unique: true
})
@CheckConstraint({
    name: "CC_MetricGroup_Valid_Name",
    filter: (x) => Sql.regex.like(x.name, "^[a-z0-9\\-]+$", "i")
})
export default class MetricGroup {

    @Column({ dataType: "BigInt", key: true, generated: "identity"})
    metricGroupID: number;

    @Column({ dataType: "Char", length: 200 })
    name: string;

    @Column({ dataType: "Char", nullable: true })
    description: string;
    metricUsers: MetricGroupUser[];
    serverMetrics: ServerMetric[];
    containerMetrics: ContainerMetric[];
    logItems: LogItem[];
    metricItems: MetricItem[];


}
