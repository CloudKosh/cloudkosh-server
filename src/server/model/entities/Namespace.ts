import Column from "@entity-access/entity-access/dist/decorators/Column.js";
import Index from "@entity-access/entity-access/dist/decorators/Index.js";
import Table from "@entity-access/entity-access/dist/decorators/Table.js";
import type Bucket from "./Bucket.js";
import type NamespaceStorage from "./NamespaceStorage.js";
import CheckConstraint from "@entity-access/entity-access/dist/decorators/CheckConstraint.js";
import Sql from "@entity-access/entity-access/dist/sql/Sql.js";
import type NamespaceContent from "./NamespaceContent.js";
import type NamespaceUser from "./NamespaceUser.js";
import DateTime from "@entity-access/entity-access/dist/types/DateTime.js";
import type AccessToken from "./AccessToken.js";
import type ImportTask from "./ImportTask.js";
import type LogItem from "./LogItem.js";
import type MetricItem from "./MetricItem.js";
import type ServerMetric from "./ServerMetric.js";
import type ContainerMetric from "./ContainerMetric.js";

/**
 * Id is a key because change of namespace display name
 * should not require changing all derived paths
 */
@Table("Namespaces")
@Index({
    name: "IX_Namespaces_Name",
    columns: [ { name: (x) => x.name , descending: false }],
    unique: true
})
@CheckConstraint({
    name: "CC_Namespace_Valid_Name",
    filter: (x) => Sql.regex.like(x.name, "^[a-z0-9\\-]+$", "i")
})
export default class Namespace {

    @Column({ dataType: "BigInt", key: true, generated: "identity"})
    id: number;

    @Column({ dataType: "Char", length: 200 })
    name: string;

    @Column({ dataType: "Char", nullable: true})
    description: string;

    @Column({ dataType: "DateTime", default: () => Sql.date.now()})
    dateCreated: DateTime;

    @Column({ dataType: "Boolean", default: () => false })
    isReady: boolean;

    @Column({ dataType: "BigInt", default: () => 0 })
    blocks: number;

    @Column({ dataType: "BigInt", default: () => 0})
    size: number;

    buckets: Bucket[];
    storages: NamespaceStorage[];
    contents: NamespaceContent[];
    namespaceUsers: NamespaceUser[];
    accessTokens: AccessToken[];
    importTasks: ImportTask[];
    logItems: LogItem[];
    metricItems: MetricItem[];
    serverMetrics: ServerMetric[];
    containerMetrics: ContainerMetric[];

}