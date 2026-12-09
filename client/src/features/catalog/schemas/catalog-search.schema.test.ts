import { FALLBACK_CATALOG_CONFIG } from "../constants/catalog-defaults";
import {
  buildCatalogSearchSchema,
  createEmptySearchValues,
  parseCatalogSearchParams,
  serializeCatalogSearchParams,
} from "./catalog-search.schema";

describe("catalog-search.schema", () => {
  const schema = buildCatalogSearchSchema(FALLBACK_CATALOG_CONFIG.fields);

  it("rejects completely empty search criteria", () => {
    const empty = createEmptySearchValues(FALLBACK_CATALOG_CONFIG.fields);
    const result = schema.safeParse(empty);

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toContain(
        "Заповніть хоча б одне поле пошуку",
      );
    }
  });

  it("accepts wildcard truncation queries like андр* and *історія*", () => {
    const values = createEmptySearchValues(FALLBACK_CATALOG_CONFIG.fields);
    values.fields["202"] = "андр*";
    values.fields["203"] = "*історія*";

    const result = schema.safeParse(values);
    expect(result.success).toBe(true);
  });

  it("rejects bare wildcard symbols without letters or digits", () => {
    const values = createEmptySearchValues(FALLBACK_CATALOG_CONFIG.fields);
    values.fields["203"] = "***";

    const result = schema.safeParse(values);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].path).toEqual(["fields", "203"]);
    }
  });

  it("validates publication year formats and ranges", () => {
    const values = createEmptySearchValues(FALLBACK_CATALOG_CONFIG.fields);
    values.fields["206"] = "abc";
    expect(schema.safeParse(values).success).toBe(false);

    values.fields["206"] = "2022-2019";
    expect(schema.safeParse(values).success).toBe(false);

    values.fields["206"] = "202*";
    expect(schema.safeParse(values).success).toBe(true);

    values.fields["206"] = "2018-2024";
    expect(schema.safeParse(values).success).toBe(true);
  });

  it("validates ISBN/ISSN characters and length", () => {
    const values = createEmptySearchValues(FALLBACK_CATALOG_CONFIG.fields);
    values.fields["207"] = "97";
    expect(schema.safeParse(values).success).toBe(false);

    values.fields["207"] = "978-966-*";
    expect(schema.safeParse(values).success).toBe(true);
  });

  it("roundtrips URL searchParams safely via parse and serialize", () => {
    const parsed = parseCatalogSearchParams(
      {
        resourceType: "books",
        onlyElectronic: "1",
        f_203: "*історія*",
        page: "3",
        sortBy: "public_year",
        sortOrder: "desc",
      },
      FALLBACK_CATALOG_CONFIG.fields,
    );

    expect(parsed.hasQuery).toBe(true);
    expect(parsed.values.resourceType).toBe("books");
    expect(parsed.values.onlyElectronic).toBe(true);
    expect(parsed.values.fields["203"]).toBe("*історія*");
    expect(parsed.page).toBe(3);
    expect(parsed.sortBy).toBe("public_year");
    expect(parsed.sortOrder).toBe("desc");

    const serialized = serializeCatalogSearchParams(parsed.values, {
      page: parsed.page,
      sortBy: parsed.sortBy,
      sortOrder: parsed.sortOrder,
    });
    expect(serialized).toContain("resourceType=books");
    expect(serialized).toContain("onlyElectronic=1");
    expect(serialized).toContain("page=3");
    expect(serialized).toContain("sortBy=public_year");
    expect(serialized).toContain("sortOrder=desc");
  });
});
