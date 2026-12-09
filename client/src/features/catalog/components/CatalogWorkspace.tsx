"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, BookmarkCheck, Search } from "lucide-react";
import { authApi } from "@/api/auth";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { IUser } from "@/types";
import { catalogApi } from "../api/catalog";
import { useSelectedRecords } from "../hooks/useSelectedRecords";
import {
  CatalogSearchFormValues,
  createEmptySearchValues,
  ParsedCatalogUrlState,
  serializeCatalogSearchParams,
} from "../schemas/catalog-search.schema";
import type {
  CatalogConfigResponse,
  CatalogSearchResult,
  CatalogSortField,
  CatalogSortOrder,
} from "../types/catalog.types";
import CatalogRecordModal from "./CatalogRecordModal";
import CatalogResultsList from "./CatalogResultsList";
import CatalogSearchForm from "./CatalogSearchForm";
import CatalogSearchRules from "./CatalogSearchRules";
import CatalogSelectedTab from "./CatalogSelectedTab";
import CatalogStaffPanel from "./CatalogStaffPanel";
import styles from "./CatalogWorkspace.module.scss";

export interface CatalogWorkspaceProps {
  initialConfig: CatalogConfigResponse;
  initialUrlState: ParsedCatalogUrlState;
}

export default function CatalogWorkspace({
  initialConfig,
  initialUrlState,
}: Readonly<CatalogWorkspaceProps>) {
  const router = useRouter();
  const [config, setConfig] = useState<CatalogConfigResponse>(initialConfig);
  const [activeTab, setActiveTab] = useState<string>("search");
  const [currentUser, setCurrentUser] = useState<IUser | null>(null);

  const [lastValues, setLastValues] = useState<CatalogSearchFormValues>(
    initialUrlState.values,
  );
  const [sortBy, setSortBy] = useState<CatalogSortField | undefined>(
    initialUrlState.sortBy,
  );
  const [sortOrder, setSortOrder] = useState<CatalogSortOrder>(
    initialUrlState.sortOrder,
  );

  const [result, setResult] = useState<CatalogSearchResult | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [detailRecno2, setDetailRecno2] = useState<number | null>(null);

  const selected = useSelectedRecords();

  const isAuthenticated = currentUser !== null;
  const isStaff =
    currentUser?.role === "admin" || currentUser?.role === "manager";

  useEffect(() => {
    const controller = new AbortController();
    const checkSession = async () => {
      try {
        const res = await authApi.me(controller.signal);
        setCurrentUser(res?.user ?? null);
      } catch {
        setCurrentUser(null);
      }
    };

    void checkSession();
    window.addEventListener("auth-change", checkSession);
    return () => {
      controller.abort();
      window.removeEventListener("auth-change", checkSession);
    };
  }, []);

  const executeSearch = useCallback(
    async (
      values: CatalogSearchFormValues,
      targetPage: number,
      targetSortBy: CatalogSortField | undefined,
      targetSortOrder: CatalogSortOrder,
      syncUrl: boolean,
    ) => {
      setIsSearching(true);
      setSearchError(null);

      if (syncUrl) {
        const qs = serializeCatalogSearchParams(values, {
          page: targetPage,
          sortBy: targetSortBy,
          sortOrder: targetSortOrder,
        });
        router.replace(qs ? `/e-catalog?${qs}` : "/e-catalog", {
          scroll: false,
        });
      }

      try {
        const data = await catalogApi.search({
          resourceType: values.resourceType,
          onlyElectronic: values.onlyElectronic,
          fields: values.fields,
          page: targetPage,
          limit: 30,
          sortBy: targetSortBy,
          sortOrder: targetSortOrder,
        });
        setResult(data);
      } catch (err: unknown) {
        setResult(null);
        setSearchError(
          err instanceof Error
            ? err.message
            : "Не вдалося виконати пошук у каталозі.",
        );
      } finally {
        setIsSearching(false);
      }
    },
    [router],
  );

  useEffect(() => {
    if (!initialUrlState.hasQuery) return;
    const frame = requestAnimationFrame(() => {
      void executeSearch(
        initialUrlState.values,
        initialUrlState.page,
        initialUrlState.sortBy,
        initialUrlState.sortOrder,
        false,
      );
    });
    return () => cancelAnimationFrame(frame);
    // Запускаємо лише один раз для початкових URL query-параметрів
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmitSearch = (values: CatalogSearchFormValues) => {
    setLastValues(values);
    setActiveTab("search");
    void executeSearch(values, 1, sortBy, sortOrder, true);
  };

  const handleClearSearch = () => {
    const empty = createEmptySearchValues(config.fields);
    setLastValues(empty);
    setSortBy(undefined);
    setSortOrder("asc");
    setResult(null);
    setSearchError(null);
    router.replace("/e-catalog", { scroll: false });
  };

  const handlePageChange = (nextPage: number) => {
    void executeSearch(lastValues, nextPage, sortBy, sortOrder, true);
  };

  const handleSortChange = (
    nextSortBy: CatalogSortField | undefined,
    nextSortOrder: CatalogSortOrder,
  ) => {
    setSortBy(nextSortBy);
    setSortOrder(nextSortOrder);
    void executeSearch(lastValues, 1, nextSortBy, nextSortOrder, true);
  };

  const handleRequireLogin = () => {
    window.location.hash = "login";
  };

  const handleRefreshConfig = async () => {
    try {
      const fresh = await catalogApi.getConfig();
      setConfig(fresh);
    } catch {
      // ignore
    }
  };

  const formResetKey = useMemo(
    () => config.fields.map((f) => f.key).join(","),
    [config.fields],
  );

  return (
    <div className={styles.workspace}>
      <header className="min-w-0">
        <h1 className={styles.pageTitle}>Електронний каталог</h1>
        <p className={styles.pageSubtitle}>
          Пошук книг, періодичних видань, статей та електронних ресурсів у фондах
          Луганської обласної універсальної наукової бібліотеки.
        </p>
      </header>

      {isStaff && <CatalogStaffPanel onCacheCleared={handleRefreshConfig} />}

      {!config.connected && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-[var(--radius)] border border-border bg-muted/60 px-3.5 py-2.5 text-[0.875rem] text-foreground"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <span>
            Сервер бази даних UniLib (Firebird) зараз працює в автономному режимі
            або не підключений у поточному оточенні. Форма пошуку та валідація
            готові до запитів.
          </span>
        </div>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="search">
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>Пошук</span>
          </TabsTrigger>
          <TabsTrigger value="selected">
            <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
            <span>Відібране ({selected.count})</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="search" className="flex flex-col gap-5">
          <CatalogSearchForm
            key={formResetKey}
            config={config}
            defaultValues={lastValues}
            isSearching={isSearching}
            onSubmitSearch={handleSubmitSearch}
            onClearSearch={handleClearSearch}
          />

          {searchError && (
            <div
              role="alert"
              className="rounded-[var(--radius)] border border-[var(--btn-danger-text)]/30 bg-[var(--btn-danger-bg)] p-3.5 text-[0.9375rem] font-medium text-[var(--btn-danger-text)]"
            >
              {searchError}
            </div>
          )}

          {result && (
            <CatalogResultsList
              result={result}
              sortOptions={config.sortOptions}
              sortBy={sortBy}
              sortOrder={sortOrder}
              isAuthenticated={isAuthenticated}
              isStaff={isStaff}
              isSelected={selected.isSelected}
              onToggleSelect={selected.toggle}
              onSelectAllOnPage={selected.addMany}
              onOpenDetail={setDetailRecno2}
              onPageChange={handlePageChange}
              onSortChange={handleSortChange}
              onRequireLogin={handleRequireLogin}
            />
          )}

          <CatalogSearchRules />
        </TabsContent>

        <TabsContent value="selected">
          <CatalogSelectedTab
            selectedIds={selected.selectedIds}
            onRemove={selected.remove}
            onClear={selected.clear}
            onOpenDetail={setDetailRecno2}
          />
        </TabsContent>
      </Tabs>

      <CatalogRecordModal
        recno2={detailRecno2}
        isAuthenticated={isAuthenticated}
        onClose={() => setDetailRecno2(null)}
        onRequireLogin={handleRequireLogin}
      />
    </div>
  );
}
