import Column from "@entity-access/entity-access/dist/decorators/Column.js";
import { RelateTo } from "@entity-access/entity-access/dist/decorators/Relate.js";
import Table from "@entity-access/entity-access/dist/decorators/Table.js";
import Sql from "@entity-access/entity-access/dist/sql/Sql.js";
import DateTime from "@entity-access/entity-access/dist/types/DateTime.js";
import ServerMetric from "./ServerMetric.js";
import MultiForeignKeys from "@entity-access/entity-access/dist/decorators/ForeignKey.js";
import MetricGroup from "./MetricGroup.js";

@Table("ContainerMetrics")
export default class ContainerMetric {

    @Column({ dataType: "BigInt", key: true })
    @RelateTo(MetricGroup, {
        property: (x) => x.metricGroup,
        inverseProperty: (x) => x.containerMetrics
    })
    metricGroupID: number;

    @Column({ dataType: "Char", length: 200, key: true })
    container: string;

    @Column({ dataType: "Char", length: 200, key: true })
    serverID: string;

    @Column({ dataType: "Char", length: 200, nullable: true })
    containerID: string;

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

    @Column({ dataType: "DateTime", nullable: true})
    started: DateTime;

    @Column({ dataType: "DateTime", nullable: true})
    created: DateTime;

    @Column({ dataType: "Char", length: 50, nullable: true })
    version: string;

    metricGroup: MetricGroup;

    @MultiForeignKeys(ServerMetric, {
        foreignKeys: [
            { foreignKey: (x) => x.metricGroupID, key: (x) => x.metricGroupID},
            { foreignKey: (x) => x.serverID, key: (x) => x.serverID}
        ],
        inverseProperty: (x) => x.containers
    })
    server: ServerMetric;

}