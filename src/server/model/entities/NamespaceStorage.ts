import Column from "@entity-access/entity-access/dist/decorators/Column.js";
import { RelateTo } from "@entity-access/entity-access/dist/decorators/Relate.js";
import Table from "@entity-access/entity-access/dist/decorators/Table.js";
import Namespace from "./Namespace.js";
import Index from "@entity-access/entity-access/dist/decorators/Index.js";
import type StorageContent from "./StorageContent.js";
import { JsonProperty } from "@entity-access/server-pages/dist/services/ModelService.js";
import { storageTypes, storageTypesType } from "./storageTypes.js";
import DateTime from "@entity-access/entity-access/dist/types/DateTime.js";
import Sql from "@entity-access/entity-access/dist/sql/Sql.js";

@Table("NamespaceStorages")
@Index({
    name: "IX_NamespaceStorage_Name",
    columns: [
        { name: (x) => x.namespaceID, descending: false },
        { name: (x) => x.name, descending: false }
    ],
    unique: true
})
export default class NamespaceStorage {

    @Column({ dataType: "BigInt", key: true, generated: "identity"})
    storageID: number;

    @Column({ dataType: "BigInt" })
    @RelateTo(Namespace, {
        property: (x) => x.namespace,
        inverseProperty: (x) => x.storages,
        foreignKeyConstraint: {
            name: "FC_NamespaceStorages_NamespaceID",
            onDelete: "restrict"
        }
    })
    namespaceID: number;

    @Column({ dataType: "Char", length: 200})
    name: string;

    @Column({ dataType: "Int", default: () => 0 })
    readPriority: number;

    @Column({ dataType: "Int", default: () => 0 })
    writePriority: number;

    @Column({ dataType: "Char", length: 100, enum: storageTypes })
    type: storageTypesType;

    @Column({ dataType: "Char", length: 200 })
    bucket: string;

    @Column({ dataType: "Char", length: 200, nullable: true })
    folder: string;

    @Column({dataType:"Char", length: 200, nullable: true })
    endpoint: string;

    @Column({dataType:"Char", length: 200, nullable: true })
    region: string;

    @Column({ dataType: "Char", length: 400, nullable: true })
    accessKeyID: string;

    @Column({ dataType: "Char", length: 400, nullable: true })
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
    encryptedPrivateKey: string;

    @Column({  dataType: "DateTime", default: () => Sql.date.now()})
    dateCreated: DateTime;

    @Column({  dataType: "DateTime", default: () => Sql.date.now()})
    dateUpdated: DateTime;

    @Column({ dataType: "DateTime", nullable: true})
    lastSync: DateTime;

    @Column({ dataType: "BigInt", default: () => 0 })
    blocks: number;

    @Column({ dataType: "BigInt", default: () => 0 })
    size: number;

    @JsonProperty({})
    secretAccessKey: string;

    @JsonProperty({})
    password: string;

    @JsonProperty({})
    privateKey: string;

    namespace: Namespace;
    storageContents: StorageContent[];

}