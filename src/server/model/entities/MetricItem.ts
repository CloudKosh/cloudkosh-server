import Column from "@entity-access/entity-access/dist/decorators/Column.js";
import Table from "@entity-access/entity-access/dist/decorators/Table.js";
import Sql from "@entity-access/entity-access/dist/sql/Sql.js";
import DateTime from "@entity-access/entity-access/dist/types/DateTime.js";

@Table("MetricItems")
export default class MetricItem {

    @Column({ dataType: "BigInt", key: true, generated: "identity"})
    metricItemID: number;

    @Column({ dataType: "BigInt" })
    namespaceID: number;
    
    @Column({ dataType:"Char", length: 200, nullable: true })
    serverID: string;

    @Column({ dataType:"Char", length: 200, nullable: true })
    hostName: string;

    @Column({ dataType:"Char", length: 200, nullable: true })
    serverGroup: string;

    @Column({ dataType:"Char", length: 200, nullable: true })
    containerID: string;

    @Column({ dataType:"Char", length: 200, nullable: true })
    container: string;

    @Column({ dataType:"Char", length: 200, nullable: true })
    serverIP: string;

    @Column({ dataType: "DateTime", default: () => Sql.date.now()})
    dateCreated: DateTime;

    @Column({ dataType: "DateTime", nullable: true})
    time: DateTime;

    @Column({ dataType:"Char", length: 200, nullable: true })
    state: string;
    
    @Column({ dataType:"Char", length: 200, nullable: true })
    status: string;

    @Column({ dataType:"BigInt", nullable: true })
    storage: string;
    
    @Column({ dataType:"Int", nullable: true })
    nCpu: string;

    @Column({ dataType:"Float", nullable: true })
    cpu: number;

    @Column({ dataType:"BigInt", nullable: true })
    memory: number;
}