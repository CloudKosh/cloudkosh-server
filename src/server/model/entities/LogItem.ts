import Column from "@entity-access/entity-access/dist/decorators/Column.js";
import { RelateTo } from "@entity-access/entity-access/dist/decorators/Relate.js";
import Table from "@entity-access/entity-access/dist/decorators/Table.js";
import Sql from "@entity-access/entity-access/dist/sql/Sql.js";
import DateTime from "@entity-access/entity-access/dist/types/DateTime.js";
import Index from "@entity-access/entity-access/dist/decorators/Index.js";
import MetricGroup from "./MetricGroup.js";

@Table("LogItems")
@Index({
    name: "IX_LogItems_ServerID",
    columns: [
        { name: (x) => x.serverID, descending: false },
        { name: (x) => x.metricGroupID, descending: false}
    ],
    filter: (x) => x.serverID != null
})
@Index({
    name: "IX_LogItems_Container",
    columns: [
        { name: (x) => x.container, descending: false },
        { name: (x) => x.serverID, descending: false },
        { name: (x) => x.metricGroupID, descending: false}
    ],
    filter: (x) => x.serverID != null && x.container != null
})
export default class LogItem {

    @Column({ dataType: "BigInt", key: true, generated: "identity"})
    logItemID: number;

    @Column({ dataType: "BigInt" })
    @RelateTo(MetricGroup, {
        property: (x) => x.metricGroup,
        inverseProperty: (x) => x.logItems
    })
    metricGroupID: number;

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
    type: string;

    @Column({ dataType:"Char", length: 200, nullable: true })
    action: string;

    @Column({ dataType:"Char", length: 20, nullable: true })
    status: string;

    @Column({ dataType:"Char", length: 200, nullable: true })
    title: string;

    @Column({ dataType:"Char", length: 200, nullable: true })
    userAgent: string;

    @Column({ dataType:"Char", length: 200, nullable: true })
    ipAddress: string;

    @Column({ dataType:"Char", nullable: true })
    url: string;

    @Column({ dataType:"Char", length: 200, nullable: true })
    appName: string;

    @Column({ dataType:"Char", length: 200, nullable: true })
    appServerID: string;

    @Column({ dataType:"Char", length: 200, nullable: true })
    requestHostName: string;

    @Column({ dataType:"Char", nullable: true })
    error: string;

    @Column({ dataType:"Char", nullable: true })
    at: string;

    @Column({ dataType:"Char", nullable: true })
    details: string;

    @Column({ dataType:"Char", nullable: true })
    lines: string;

    metricGroup: MetricGroup;
}