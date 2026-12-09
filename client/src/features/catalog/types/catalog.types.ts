import type { z } from "zod";
import type {
  catalogElectronicResourceSchema,
  catalogHoldingItemSchema,
  catalogRecordDetailSchema,
  catalogRecordItemSchema,
  catalogResourceTypeSchema,
  catalogSearchResponseSchema,
  catalogSortFieldSchema,
  catalogSortOrderSchema,
} from "../schemas/catalog-search.schema";

export type CatalogResourceType = z.infer<typeof catalogResourceTypeSchema>;
export type CatalogSortField = z.infer<typeof catalogSortFieldSchema>;
export type CatalogSortOrder = z.infer<typeof catalogSortOrderSchema>;

export type CatalogFieldSemanticKey =
  | "storage"
  | "invnum"
  | "author"
  | "title"
  | "place"
  | "publisher"
  | "year"
  | "isbn"
  | "subject"
  | "classification"
  | "workplace"
  | "other";

export interface CatalogFieldDefinition {
  recno: number;
  key: string;
  semanticKey: CatalogFieldSemanticKey;
  label: string;
  type: "text" | "select";
  wide: boolean;
  placeholder?: string;
}

export interface CatalogOptionItem {
  value: string;
  label: string;
}

export interface CatalogSortOption {
  value: CatalogSortField;
  label: string;
}

export interface CatalogConfigResponse {
  connected: boolean;
  fields: CatalogFieldDefinition[];
  storageLocations: CatalogOptionItem[];
  resourceTypes: Array<{ value: CatalogResourceType; label: string }>;
  sortOptions: CatalogSortOption[];
}

export type CatalogElectronicResource = z.infer<
  typeof catalogElectronicResourceSchema
>;
export type CatalogRecordItem = z.infer<typeof catalogRecordItemSchema>;
export type CatalogHoldingItem = z.infer<typeof catalogHoldingItemSchema>;
export type CatalogRecordDetail = z.infer<typeof catalogRecordDetailSchema>;
export type CatalogSearchResult = z.infer<typeof catalogSearchResponseSchema>;

export interface CatalogSearchRequest {
  resourceType: CatalogResourceType;
  onlyElectronic: boolean;
  fields: Record<string, string>;
  page: number;
  limit?: number;
  sortBy?: CatalogSortField;
  sortOrder?: CatalogSortOrder;
}

export interface CatalogStatusResponse {
  configured: boolean;
  connected: boolean;
  latencyMs: number | null;
  error?: string;
  totals: {
    physical: number;
    analytical: number;
    total: number;
  } | null;
  cachedFieldsCount: number;
  writeStatsEnabled: boolean;
}
