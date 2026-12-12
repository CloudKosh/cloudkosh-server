import Column from "@entity-access/entity-access/dist/decorators/Column.js";
import Table from "@entity-access/entity-access/dist/decorators/Table.js";
import type FileBlock from "./FileBlock.js";
import type BucketFile from "./BucketFile.js";
import type FileVersionBlock from "./FileVersionBlock.js";
import { RelateTo } from "@entity-access/entity-access/dist/decorators/Relate.js";
import Namespace from "./Namespace.js";
import type StorageContent from "./StorageContent.js";
import DateTime from "@entity-access/entity-access/dist/types/DateTime.js";
import Sql from "@entity-access/entity-access/dist/sql/Sql.js";
import Index from "@entity-access/entity-access/dist/decorators/Index.js";

@Table("NamespaceContents")
@Index({
    name: "IX_NamespaceContent_Partial",
    columns: [
        { name: (x) => x.dateCreated, descending: false }
    ],
    filter: (x) => x.ready === false
})
@Index({
    name: "IX_NamespaceContent_Stale",
    columns: [
        { name: (x) => x.stale, descending: false }
    ],
    filter: (x) => x.stale === true
})
@Index({
    name: "IX_NamespaceContent_Hash",
    columns: [
        { name: (x) => x.sha256, descending: false }
    ],
    filter: (x) => x.sha256 !== null
})
// @Index({
//     name: "IX_NamespaceContent_Sync",
//     columns: [
//         { name: (x) => x.namespaceID, descending: false },
//         { name: (x) => x.dateCreated, descending: false }
//     ]
// })
export default class NamespaceContent {

    @Column({dataType: "BigInt", key: true, generated: "identity"})
    contentID: number;

    @Column({ dataType: "BigInt"})
    @RelateTo(Namespace, {
        property: (x) => x.namespace,
        inverseProperty: (x) => x.contents,
        foreignKeyConstraint: {
            name: "FC_NamespaceContents_NamespaceID",
            onDelete: "restrict"
        }
    })
    namespaceID: number;

    @Column({ dataType: "ByteArray", nullable: true})
    sha256: Buffer;

    @Column({ dataType: "BigInt" })
    size: number;

    @Column({ dataType: "Boolean", default: () => false})
    ready: boolean;

    @Column({ dataType: "Boolean", default: () => false})
    stale: boolean;

    /** 
     * This is important, if we have to change the path,
     * by including version or any other information.
     */
    @Column({ dataType:"Char", length: 1024 })
    keyPath: string;

    @Column({ dataType: "DateTime", default: () => Sql.date.now()})
    dateCreated: DateTime;

    fileBlocks: FileBlock[];

    files: BucketFile[];
    fileVersionBlocks: FileVersionBlock[];

    namespace: Namespace;
    storageContents: StorageContent[];
    
}