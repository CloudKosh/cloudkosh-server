import Column from "@entity-access/entity-access/dist/decorators/Column.js";
import { RelateTo } from "@entity-access/entity-access/dist/decorators/Relate.js";
import Table from "@entity-access/entity-access/dist/decorators/Table.js";
import Sql from "@entity-access/entity-access/dist/sql/Sql.js";
import DateTime from "@entity-access/entity-access/dist/types/DateTime.js";
import type ContainerMetric from "./ContainerMetric.js";
import Index from "@entity-access/entity-access/dist/decorators/Index.js";
import MetricGroup from "./MetricGroup.js";
import type ServerCommand from "./ServerCommand.js";

@Table("ServerMetrics")

@Index({
    name: "IX_ServerMetric_DateUpdated",
    columns: [
        { name: (x) => x.dateUpdated, descending: true },
        { name: (x) => x.metricGroupID, descending: false }
    ]
})

export default class ServerMetric {

    @Column({ dataType: "BigInt", key: true })
    @RelateTo(MetricGroup, {
        property: (x) => x.metricGroup,
        inverseProperty: (x) => x.serverMetrics
    })
    metricGroupID: number;
    
    @Column({ dataType: "Char", length: 200, key: true })
    serverID: string;

    @Column({ dataType: "Char", length: 50, nullable: true })
    status: string;

    @Column({ dataType: "Double", nullable: true })
    cpu: number;

    @Column({ dataType: "Double", nullable: true })
    memory: number;

    @Column({ dataType: "Double", nullable: true })
    memoryUsed: number;

    @Column({ dataType: "Double", nullable: true })
    memoryLimit: number;

    @Column({ dataType: "DateTime", default: () => Sql.date.now()})
    dateUpdated: DateTime;

    metricGroup: MetricGroup;
    containers: ContainerMetric[];
    serverCommands: ServerCommand[];
}