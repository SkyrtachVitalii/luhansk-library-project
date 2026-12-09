import { cache } from "react";
import { BACKEND_URL, FETCH_TIMEOUT_MS } from "@/api/config";
import { FALLBACK_CATALOG_CONFIG } from "../constants/catalog-defaults";
import type { CatalogConfigResponse } from "../types/catalog.types";

export const catalogServerApi = {
  getConfig: cache(async (): Promise<CatalogConfigResponse> => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/catalog/config`, {
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        cache: "no-store",
      });

      if (!res.ok) {
        return FALLBACK_CATALOG_CONFIG;
      }

      return (await res.json()) as CatalogConfigResponse;
    } catch {
      return FALLBACK_CATALOG_CONFIG;
    }
  }),
};
