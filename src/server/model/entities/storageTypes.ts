export const storageTypes = [ "s3", "disk", "azure-blob", "cloud-kosh-ns", "cloud-kosh-bucket" ] as const;
export type storageTypesType = typeof storageTypes[number];
