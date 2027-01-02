import Column from "@entity-access/entity-access/dist/decorators/Column.js";
import { RelateTo } from "@entity-access/entity-access/dist/decorators/Relate.js";
import Table from "@entity-access/entity-access/dist/decorators/Table.js";
import { JsonProperty } from "@entity-access/server-pages/dist/services/ModelService.js";
import Namespace from "./Namespace.js";
import Bucket from "./Bucket.js";
import DateTime from "@entity-access/entity-access/dist/types/DateTime.js";
import Sql from "@entity-access/entity-access/dist/sql/Sql.js";
import { storageTypes, storageTypesType } from "./storageTypes.js";

const statusTypes = [ "started", "failed", "completed", "restart" ] as const;
export type statusType = typeof statusTypes[number];


@Table("ImportTasks")
export default class ImportTask {

    @Column({ dataType: "BigInt", key: true, generated: "identity"})
    taskID: number;

    @Column({ dataType: "BigInt"})
    @RelateTo(Namespace, {
        property: (x) => x.destNamespace,
        inverseProperty: (x) => x.importTasks,
        foreignKeyConstraint: {
            name: "FC_ImportTasks_Namespace",
            onDelete:  "restrict"
        }
    })
    destNamespaceID: number;

    @Column({ dataType: "BigInt", nullable: true})
    @RelateTo(Bucket, {
        property: (x) => x.destBucket,
        inverseProperty: (x) => x.importTasks
    })
    destBucketID: number;

    @Column({ dataType: "Char", enum: statusTypes, default: () => "started"})
    status: statusType;

    @Column({ dataType: "Char", nullable: true})
    nextToken: string;

    @Column({ dataType: "Char", length: 20, enum: storageTypes})
    sourceType: storageTypesType;

    @Column({ dataType: "Char", nullable: true})
    folder: string;

    @Column({ dataType: "Char", nullable: true})
    encryptedConnectionString: string;

    @Column({ dataType: "Char", nullable: true})
    encryptedPrivateKey: string;

    @Column({ dataType: "Char", nullable: true})
    bucket: string;

    @Column({ dataType: "Char", nullable: true})
    region: string;

    @Column({ dataType: "Char", nullable: true})
    endpoint: string;

    @Column({ dataType: "Char", nullable: true})
    accessKeyID: string;

    @Column({ dataType: "Char", nullable: true})
    encryptedSecretAccessKey: string;

    @Column({ dataType: "Char", nullable: true})
    host: string;

    @Column({ dataType: "Int", nullable: true})
    port: number;

    @Column({ dataType: "Char", nullable: true})
    username: string;

    @Column({ dataType: "Char", nullable: true})
    encryptedPassword: string;


    @Column({ dataType: "Char", nullable: true})
    container: string;

    @Column({ dataType: "BigInt", default: () => 0})
    objectsImported: number;

    @Column({ dataType: "BigInt", default: () => 0})
    sizeImported: number;

    @Column({ dataType: "DateTime", default: () => Sql.date.now()})
    dateCreated: DateTime;

    @Column({ dataType: "DateTime", default: () => Sql.date.now()})
    dateUpdated: DateTime;

    @Column({ dataType: "Char", nullable: true})
    lastError: string;

    @JsonProperty({})
    connectionString: string;

    @JsonProperty({})
    secretAccessKey: string;

    @JsonProperty({})
    password: string;

    @JsonProperty({})
    privateKey: string;

    destNamespace: Namespace;
    destBucket: Bucket;

}