import {
  catalogRecordDetailSchema,
  catalogRecordItemSchema,
  catalogSearchResponseSchema,
} from "../schemas/catalog-search.schema";
import type {
  CatalogConfigResponse,
  CatalogRecordDetail,
  CatalogRecordItem,
  CatalogSearchRequest,
  CatalogSearchResult,
  CatalogStatusResponse,
} from "../types/catalog.types";

export class CatalogApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "CatalogApiError";
  }
}

async function parseErrorMessage(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { message?: string | string[] };
    if (Array.isArray(data.message)) {
      return data.message.join("; ");
    }
    if (typeof data.message === "string" && data.message.trim()) {
      return data.message;
    }
  } catch {
    // ignore JSON parse errors
  }
  return `Помилка запиту (${res.status}).`;
}

export const catalogApi = {
  async getConfig(signal?: AbortSignal): Promise<CatalogConfigResponse> {
    const res = await fetch("/api/catalog/config", {
      credentials: "include",
      signal,
    });
    if (!res.ok) {
      throw new CatalogApiError(await parseErrorMessage(res), res.status);
    }
    return (await res.json()) as CatalogConfigResponse;
  },

  async search(
    payload: CatalogSearchRequest,
    signal?: AbortSignal,
  ): Promise<CatalogSearchResult> {
    const res = await fetch("/api/catalog/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload),
      signal,
    });
    if (!res.ok) {
      throw new CatalogApiError(await parseErrorMessage(res), res.status);
    }
    const json: unknown = await res.json();
    const parsed = catalogSearchResponseSchema.safeParse(json);
    if (!parsed.success) {
      throw new CatalogApiError(
        "Отримано некоректний формат відповіді від сервера каталогу.",
        502,
      );
    }
    return parsed.data;
  },

  async getRecordById(
    recno2: number,
    signal?: AbortSignal,
  ): Promise<CatalogRecordDetail> {
    const res = await fetch(`/api/catalog/records/${recno2}`, {
      credentials: "include",
      signal,
    });
    if (!res.ok) {
      throw new CatalogApiError(await parseErrorMessage(res), res.status);
    }
    const json: unknown = await res.json();
    const parsed = catalogRecordDetailSchema.safeParse(json);
    if (!parsed.success) {
      throw new CatalogApiError(
        "Отримано некоректний формат картки видання.",
        502,
      );
    }
    return parsed.data;
  },

  async getRecordsBatch(
    ids: number[],
    signal?: AbortSignal,
  ): Promise<CatalogRecordItem[]> {
    if (ids.length === 0) return [];
    const res = await fetch("/api/catalog/records/batch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ ids }),
      signal,
    });
    if (!res.ok) {
      throw new CatalogApiError(await parseErrorMessage(res), res.status);
    }
    const json: unknown = await res.json();
    const parsed = catalogRecordItemSchema.array().safeParse(json);
    if (!parsed.success) {
      throw new CatalogApiError(
        "Отримано некоректний формат списку записів.",
        502,
      );
    }
    return parsed.data;
  },

  async exportSelected(ids: number[]): Promise<Blob> {
    const res = await fetch("/api/catalog/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ ids }),
    });
    if (!res.ok) {
      throw new CatalogApiError(await parseErrorMessage(res), res.status);
    }
    return res.blob();
  },

  getFileDownloadUrl(recno: number): string {
    return `/api/catalog/files/${recno}`;
  },

  async getStatus(signal?: AbortSignal): Promise<CatalogStatusResponse> {
    const res = await fetch("/api/catalog/status", {
      credentials: "include",
      signal,
    });
    if (!res.ok) {
      throw new CatalogApiError(await parseErrorMessage(res), res.status);
    }
    return (await res.json()) as CatalogStatusResponse;
  },

  async clearCache(): Promise<{ ok: boolean }> {
    const res = await fetch("/api/catalog/cache/clear", {
      method: "POST",
      credentials: "include",
    });
    if (!res.ok) {
      throw new CatalogApiError(await parseErrorMessage(res), res.status);
    }
    return (await res.json()) as { ok: boolean };
  },
};
