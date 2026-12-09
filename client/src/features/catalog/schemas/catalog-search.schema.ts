import { z } from "zod";
import type { CatalogFieldDefinition } from "../types/catalog.types";

export const catalogResourceTypeSchema = z.enum([
  "all",
  "books",
  "articles",
  "periodicals",
  "dissertations",
  "other",
]);

export const catalogSortFieldSchema = z.enum([
  "press_marks",
  "author",
  "heading",
  "public_year",
  "volumes",
]);

export const catalogSortOrderSchema = z.enum(["asc", "desc"]);

const YEAR_PATTERN = /^(\d{4}|\d{1,4}\*|\d{4}-\d{4})$/;
const ISBN_PATTERN = /^[0-9xX\-\s*]+$/;
const MEANINGFUL_CHAR_PATTERN = /[\p{L}\p{N}]/u;

function validateSingleFieldValue(
  value: string,
  field: CatalogFieldDefinition | undefined,
): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  if (trimmed.length > 200) {
    return "Максимум 200 символів у полі пошуку.";
  }

  if (
    (trimmed.includes("*") || trimmed.includes("_")) &&
    !MEANINGFUL_CHAR_PATTERN.test(trimmed)
  ) {
    return "Додайте хоча б одну літеру або цифру поруч із символом *.";
  }

  if (field?.semanticKey === "year") {
    if (!YEAR_PATTERN.test(trimmed)) {
      return "Вкажіть рік у форматі РРРР (наприклад, 2021 або 202*).";
    }
    if (trimmed.includes("-")) {
      const [fromStr, toStr] = trimmed.split("-");
      const from = Number.parseInt(fromStr, 10);
      const to = Number.parseInt(toStr, 10);
      const maxYear = new Date().getFullYear() + 1;
      if (from < 1400 || to > maxYear || from > to) {
        return "Некоректний діапазон років видання.";
      }
    }
  }

  if (field?.semanticKey === "isbn") {
    if (!ISBN_PATTERN.test(trimmed)) {
      return "ISBN/ISSN може містити лише цифри, дефіси, X та символ *.";
    }
    const meaningfulLength = trimmed.replace(/[\-\s*]/g, "").length;
    if (meaningfulLength < 3) {
      return "Введіть щонайменше 3 символи для пошуку за ISBN/ISSN.";
    }
  }

  return null;
}

export const baseCatalogSearchFormSchema = z.object({
  resourceType: catalogResourceTypeSchema,
  onlyElectronic: z.boolean(),
  fields: z.record(z.string(), z.string()),
});

export function buildCatalogSearchSchema(
  fieldDefinitions: readonly CatalogFieldDefinition[],
) {
  const byKey = new Map(fieldDefinitions.map((f) => [f.key, f]));

  return baseCatalogSearchFormSchema.superRefine((data, ctx) => {
    let hasActiveCriterion =
      data.resourceType !== "all" || data.onlyElectronic === true;

    for (const [key, rawVal] of Object.entries(data.fields)) {
      const trimmed = (rawVal ?? "").trim();
      if (!trimmed) continue;

      hasActiveCriterion = true;
      const err = validateSingleFieldValue(trimmed, byKey.get(key));
      if (err) {
        ctx.addIssue({
          code: "custom",
          path: ["fields", key],
          message: err,
        });
      }
    }

    if (!hasActiveCriterion) {
      ctx.addIssue({
        code: "custom",
        path: ["root"],
        message:
          "Заповніть хоча б одне поле пошуку, оберіть «Вид ресурсу» або позначте «Електронна бібліотека».",
      });
    }
  });
}

export const catalogSearchFormSchema = buildCatalogSearchSchema([]);

export type CatalogSearchFormValues = z.infer<typeof baseCatalogSearchFormSchema>;

export const catalogElectronicResourceSchema = z.object({
  recno: z.number(),
  type: z.enum(["file", "url"]),
  label: z.string(),
  url: z.string().nullable(),
  requiresAuth: z.boolean(),
});

export const catalogRecordItemSchema = z.object({
  recno2: z.number(),
  rootId: z.number().nullable(),
  status: z.string(),
  pressMarksTop: z.string(),
  pressMarksRest: z.string(),
  author: z.string().nullable(),
  heading: z.string(),
  restInfo: z.string().nullable(),
  publicYear: z.string().nullable(),
  volumes: z.string().nullable(),
  description: z.string(),
  coverDataUrl: z.string().nullable(),
  electronicResources: z.array(catalogElectronicResourceSchema),
});

export const catalogSearchResponseSchema = z.object({
  items: z.array(catalogRecordItemSchema),
  meta: z.object({
    total: z.number(),
    page: z.number(),
    limit: z.number(),
    totalPages: z.number(),
  }),
});

export const catalogHoldingItemSchema = z.object({
  invnum: z.string(),
  department: z.string(),
  sigla: z.string().nullable(),
  movingSigla: z.string().nullable(),
  count: z.number(),
  onShelf: z.boolean(),
  dueDate: z.string().nullable(),
});

export const catalogRecordDetailSchema = catalogRecordItemSchema.extend({
  isbnIssn: z.array(z.string()),
  udc: z.array(z.string()),
  bbk: z.array(z.string()),
  subjects: z.array(z.string()),
  publishers: z.array(z.string()),
  holdings: z.array(catalogHoldingItemSchema),
});

export interface ParsedCatalogUrlState {
  hasQuery: boolean;
  values: CatalogSearchFormValues;
  page: number;
  sortBy?: z.infer<typeof catalogSortFieldSchema>;
  sortOrder: z.infer<typeof catalogSortOrderSchema>;
}

export function createEmptySearchValues(
  fields: readonly CatalogFieldDefinition[],
): CatalogSearchFormValues {
  const initialFields: Record<string, string> = {};
  for (const field of fields) {
    initialFields[field.key] = "";
  }
  return {
    resourceType: "all",
    onlyElectronic: false,
    fields: initialFields,
  };
}

export function parseCatalogSearchParams(
  searchParams: Record<string, string | string[] | undefined>,
  fields: readonly CatalogFieldDefinition[],
): ParsedCatalogUrlState {
  const getSingle = (key: string): string | undefined => {
    const val = searchParams[key];
    return Array.isArray(val) ? val[0] : val;
  };

  const values = createEmptySearchValues(fields);

  const rtParsed = catalogResourceTypeSchema.safeParse(
    getSingle("resourceType"),
  );
  if (rtParsed.success) {
    values.resourceType = rtParsed.data;
  }

  values.onlyElectronic = getSingle("onlyElectronic") === "1";

  for (const field of fields) {
    const raw = getSingle(`f_${field.key}`);
    if (typeof raw === "string" && raw.trim()) {
      values.fields[field.key] = raw.trim().slice(0, 200);
    }
  }

  const pageRaw = Number.parseInt(getSingle("page") ?? "1", 10);
  const page = Number.isInteger(pageRaw) && pageRaw >= 1 ? pageRaw : 1;

  const sortByParsed = catalogSortFieldSchema.safeParse(getSingle("sortBy"));
  const sortOrderParsed = catalogSortOrderSchema.safeParse(
    getSingle("sortOrder"),
  );

  const hasFieldValues = Object.values(values.fields).some(
    (v) => v.trim() !== "",
  );
  const hasQuery =
    values.resourceType !== "all" || values.onlyElectronic || hasFieldValues;

  return {
    hasQuery,
    values,
    page,
    sortBy: sortByParsed.success ? sortByParsed.data : undefined,
    sortOrder: sortOrderParsed.success ? sortOrderParsed.data : "asc",
  };
}

export function serializeCatalogSearchParams(
  values: CatalogSearchFormValues,
  options?: {
    page?: number;
    sortBy?: z.infer<typeof catalogSortFieldSchema>;
    sortOrder?: z.infer<typeof catalogSortOrderSchema>;
  },
): string {
  const params = new URLSearchParams();

  if (values.resourceType !== "all") {
    params.set("resourceType", values.resourceType);
  }
  if (values.onlyElectronic) {
    params.set("onlyElectronic", "1");
  }

  for (const [key, val] of Object.entries(values.fields)) {
    const trimmed = val.trim();
    if (trimmed) {
      params.set(`f_${key}`, trimmed);
    }
  }

  if (options?.page && options.page > 1) {
    params.set("page", String(options.page));
  }
  if (options?.sortBy) {
    params.set("sortBy", options.sortBy);
    if (options.sortOrder && options.sortOrder !== "asc") {
      params.set("sortOrder", options.sortOrder);
    }
  }

  return params.toString();
}
