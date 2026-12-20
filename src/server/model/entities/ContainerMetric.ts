import Column from "@entity-access/entity-access/dist/decorators/Column.js";
import { RelateTo } from "@entity-access/entity-access/dist/decorators/Relate.js";
import Table from "@entity-access/entity-access/dist/decorators/Table.js";
import Sql from "@entity-access/entity-access/dist/sql/Sql.js";
import DateTime from "@entity-access/entity-access/dist/types/DateTime.js";
import Namespace from "./Namespace.js";
import ServerMetric from "./ServerMetric.js";
import MultiForeignKeys from "@entity-access/entity-access/dist/decorators/ForeignKey.js";

@Table("ContainerMetrics")
export default class ContainerMetric {

    @Column({ dataType: "BigInt", key: true })
    @RelateTo(Namespace, {
        property: (x) => x.namespace,
        inverseProperty: (x) => x.containerMetrics
    })
    namespaceID: number;

    @Column({ dataType: "Char", length: 200, key: true })
    container: string;

    @Column({ dataType: "Char", length: 200, key: true })
    serverHost: string;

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

    namespace: Namespace;

    @MultiForeignKeys(ServerMetric, {
        foreignKeys: [
            { foreignKey: (x) => x.namespaceID, key: (x) => x.namespaceID},
            { foreignKey: (x) => x.serverHost, key: (x) => x.serverHost}
        ],
        inverseProperty: (x) => x.containers
    })
    server: ServerMetric;

}