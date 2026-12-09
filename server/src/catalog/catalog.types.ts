import type { SupportedCharacterSet } from 'node-firebird';

export type CatalogResourceType =
  'all' | 'books' | 'articles' | 'periodicals' | 'dissertations' | 'other';

export type CatalogSortField =
  'press_marks' | 'author' | 'heading' | 'public_year' | 'volumes';

export type CatalogSortOrder = 'asc' | 'desc';

export type CatalogFieldSemanticKey =
  | 'storage'
  | 'invnum'
  | 'author'
  | 'title'
  | 'place'
  | 'publisher'
  | 'year'
  | 'isbn'
  | 'subject'
  | 'classification'
  | 'workplace'
  | 'other';

export interface UnilibConnectionConfig {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  charset: SupportedCharacterSet;
  booksDir: string | null;
  writeStats: boolean;
  timeoutMs: number;
}

export interface UnfFieldMeta {
  rmIndex: string;
  rmField: string | null;
  tableName: string;
  fieldName: string;
  fieldType: string;
  fieldNum: number | null;
  bg: string | null;
  ed: string | null;
  rep: string | null;
  id?: string;
  subtable?: string;
  rsys: boolean;
}

export interface UnfRootEntry {
  root: UnfFieldMeta;
  subfields: Map<string, UnfFieldMeta>;
}

export interface CatalogOptionRow {
  recno: number;
  title: string;
  memo: string;
}

export interface CatalogFieldDefinition {
  recno: number;
  key: string;
  semanticKey: CatalogFieldSemanticKey;
  label: string;
  type: 'text' | 'select';
  wide: boolean;
  placeholder?: string;
}

export interface CatalogStorageLocation {
  value: string;
  label: string;
}

export interface CatalogResourceTypeOption {
  value: CatalogResourceType;
  label: string;
}

export interface CatalogSortOption {
  value: CatalogSortField;
  label: string;
}

export interface CatalogConfigResponse {
  connected: boolean;
  fields: CatalogFieldDefinition[];
  storageLocations: CatalogStorageLocation[];
  resourceTypes: CatalogResourceTypeOption[];
  sortOptions: CatalogSortOption[];
}

export interface CatalogElectronicResource {
  recno: number;
  type: 'file' | 'url';
  label: string;
  url: string | null;
  requiresAuth: boolean;
}

export interface CatalogRecordItem {
  recno2: number;
  rootId: number | null;
  status: string;
  pressMarksTop: string;
  pressMarksRest: string;
  author: string | null;
  heading: string;
  restInfo: string | null;
  publicYear: string | null;
  volumes: string | null;
  description: string;
  coverDataUrl: string | null;
  electronicResources: CatalogElectronicResource[];
}

export interface CatalogHoldingItem {
  invnum: string;
  department: string;
  sigla: string | null;
  movingSigla: string | null;
  count: number;
  onShelf: boolean;
  dueDate: string | null;
}

export interface CatalogRecordDetail extends CatalogRecordItem {
  isbnIssn: string[];
  udc: string[];
  bbk: string[];
  subjects: string[];
  publishers: string[];
  holdings: CatalogHoldingItem[];
}

export interface CatalogSearchMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CatalogSearchResult {
  items: CatalogRecordItem[];
  meta: CatalogSearchMeta;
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

export interface CompiledUnfQuery {
  whereSql: string;
  params: unknown[];
}

export interface DownloadableFileResult {
  buffer: Buffer;
  filename: string;
  mimeType: string;
  recno2: number;
}
