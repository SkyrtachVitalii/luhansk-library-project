import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { authApi } from "@/api/auth";
import { catalogApi } from "../api/catalog";
import { FALLBACK_CATALOG_CONFIG } from "../constants/catalog-defaults";
import { createEmptySearchValues } from "../schemas/catalog-search.schema";
import CatalogWorkspace from "./CatalogWorkspace";

const mockReplace = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: mockReplace,
  }),
}));

jest.mock("@/api/auth", () => ({
  authApi: {
    me: jest.fn(),
  },
}));

jest.mock("../api/catalog", () => ({
  catalogApi: {
    search: jest.fn(),
    getRecordById: jest.fn(),
    getRecordsBatch: jest.fn(),
    exportSelected: jest.fn(),
    getFileDownloadUrl: jest.fn((recno: number) => `/api/catalog/files/${recno}`),
    getStatus: jest.fn(),
    clearCache: jest.fn(),
    getConfig: jest.fn(),
  },
}));

describe("CatalogWorkspace", () => {
  const initialUrlState = {
    hasQuery: false,
    values: createEmptySearchValues(FALLBACK_CATALOG_CONFIG.fields),
    page: 1,
    sortBy: undefined,
    sortOrder: "asc" as const,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    window.localStorage.clear();
    (authApi.me as jest.Mock).mockResolvedValue({ user: null });
  });

  it("renders search form, Правила пошуку, and executes search", async () => {
    (catalogApi.search as jest.Mock).mockResolvedValue({
      items: [
        {
          recno2: 101,
          rootId: 1,
          status: "eam0",
          pressMarksTop: "84(4УКР)",
          pressMarksRest: "К-71",
          author: "Костенко Л. В.",
          heading: "Берестечко",
          restInfo: "історичний роман",
          publicYear: "1999",
          volumes: "180 с.",
          description: "Берестечко — історичний роман, 1999 — 180 с.",
          coverDataUrl: null,
          electronicResources: [
            {
              recno: 55,
              type: "file",
              label: "berestechko.pdf",
              url: null,
              requiresAuth: true,
            },
          ],
        },
      ],
      meta: { total: 1, page: 1, limit: 30, totalPages: 1 },
    });

    render(
      <CatalogWorkspace
        initialConfig={{ ...FALLBACK_CATALOG_CONFIG, connected: true }}
        initialUrlState={initialUrlState}
      />,
    );

    expect(screen.getByText("Правила пошуку")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Назва"), {
      target: { value: "Берестечко" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Пошук$/i }));

    expect(await screen.findByText(/Костенко Л\. В\./i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /berestechko\.pdf \(Увійти\)/i }),
    ).toBeInTheDocument();
  });

  it("displays staff panel and bulk selection for manager/admin", async () => {
    (authApi.me as jest.Mock).mockResolvedValue({
      user: {
        id: 2,
        role: "manager",
        firstName: "Іван",
        lastName: "Бібліотекар",
      },
    });
    (catalogApi.getStatus as jest.Mock).mockResolvedValue({
      configured: true,
      connected: true,
      latencyMs: 12,
      totals: { physical: 1000, analytical: 500, total: 1500 },
      cachedFieldsCount: 11,
      writeStatsEnabled: false,
    });
    (catalogApi.search as jest.Mock).mockResolvedValue({
      items: [
        {
          recno2: 101,
          rootId: 1,
          status: "eam0",
          pressMarksTop: "84",
          pressMarksRest: "",
          author: "Автор",
          heading: "Книга",
          restInfo: null,
          publicYear: "2020",
          volumes: null,
          description: "Книга — 2020",
          coverDataUrl: null,
          electronicResources: [],
        },
      ],
      meta: { total: 1, page: 1, limit: 30, totalPages: 1 },
    });

    render(
      <CatalogWorkspace
        initialConfig={{ ...FALLBACK_CATALOG_CONFIG, connected: true }}
        initialUrlState={initialUrlState}
      />,
    );

    expect(
      await screen.findByText(/Підключено \(12 мс\)/i),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Назва"), {
      target: { value: "Книга" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Пошук$/i }));

    expect(
      await screen.findByRole("button", { name: /Вибрати всі на сторінці/i }),
    ).toBeInTheDocument();
  });

  it("handles 503 catalog unavailability gracefully without crashing", async () => {
    (catalogApi.search as jest.Mock).mockRejectedValue(
      new Error("Електронний каталог UniLib тимчасово недоступний."),
    );

    render(
      <CatalogWorkspace
        initialConfig={FALLBACK_CATALOG_CONFIG}
        initialUrlState={initialUrlState}
      />,
    );

    fireEvent.change(screen.getByLabelText("Автор"), {
      target: { value: "андр*" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Пошук$/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/Електронний каталог UniLib тимчасово недоступний/i),
      ).toBeInTheDocument();
    });
  });
});
