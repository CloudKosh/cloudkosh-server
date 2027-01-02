import Column from "@entity-access/entity-access/dist/decorators/Column.js";
import { RelateTo } from "@entity-access/entity-access/dist/decorators/Relate.js";
import Table from "@entity-access/entity-access/dist/decorators/Table.js";
import Bucket from "./Bucket.js";
import type BucketFile from "./BucketFile.js";
import Index from "@entity-access/entity-access/dist/decorators/Index.js";

/**
 * Why this exists as a separate class?
 *
 * 1. We do not want to increase bucket files indexes.
 * 2. For faster access we have not tokenized file path, but for folders
 *    it is advisable to tokenize (name to bigint mapping) to reduce index size.
 * 3. Reading folders should be faster and independent.
 * 4. Folders can have expiry, public access etc.
 * 5. Folders will be created asynchronously (thus reducing transaction burden)
 * 6. Unlike other storages, folders will contain size if bucket has size calculation enabled.
 */
@Table("BucketFolders")
@Index({
    name: "UX_BucketFolder_Name",
    columns: [
        { name: (x) => x.bucketID, descending: false },
        { name: (x) => x.parentID, descending: false },
        { name: (x) => x.name, descending: false}
    ],
    unique: true
})
export default class BucketFolder {

    @Column({ dataType: "BigInt", key: true, generated: "identity"})
    folderID: number;

    @Column({ dataType: "BigInt"})
    @RelateTo(Bucket, {
        property: (x) => x.bucket,
        inverseProperty: (x) => x.folders,
        foreignKeyConstraint: {
            name: "FC_BucketFolders_BucketID",
            onDelete: "set-null"
        }
    })
    bucketID: number;

    @Column({ dataType: "Char", length: 1024 })
    name: string;

    @Column({ dataType: "BigInt", nullable: true})
    @RelateTo(BucketFolder, {
        property: (x) => x.parent,
        inverseProperty: (x) => x.children,
         foreignKeyConstraint: {
            name: "FC_BucketFolders_ParentID",
            onDelete: "restrict"
        }
    })
    parentID: number;

    @Column({ dataType: "BigInt", default: () => 0})
    size: number;

    @Column({ dataType: "BigInt", default: () => 0})
    total: number;

    bucket: Bucket
    files: BucketFile[];

    parent: BucketFolder;
    children: BucketFolder[];

}