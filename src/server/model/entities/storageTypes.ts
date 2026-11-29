export const storageTypes = [ "s3", "nas", "azure-blob", "cloud-kosh-ns", "cloud-kosh-bucket" ] as const;
export type storageTypesType = typeof storageTypes[number];
