"use client";

import React, { useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eraser, FileText, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { READER_REQUEST_URL } from "../constants/catalog-defaults";
import {
  buildCatalogSearchSchema,
  CatalogSearchFormValues,
  createEmptySearchValues,
} from "../schemas/catalog-search.schema";
import type { CatalogConfigResponse } from "../types/catalog.types";
import styles from "./CatalogWorkspace.module.scss";

export interface CatalogSearchFormProps {
  config: CatalogConfigResponse;
  defaultValues: CatalogSearchFormValues;
  isSearching: boolean;
  onSubmitSearch: (values: CatalogSearchFormValues) => void;
  onClearSearch: () => void;
}

export default function CatalogSearchForm({
  config,
  defaultValues,
  isSearching,
  onSubmitSearch,
  onClearSearch,
}: Readonly<CatalogSearchFormProps>) {
  const schema = useMemo(
    () => buildCatalogSearchSchema(config.fields),
    [config.fields],
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CatalogSearchFormValues>({
    resolver: zodResolver(schema),
    defaultValues,
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const handleReset = () => {
    reset(createEmptySearchValues(config.fields));
    onClearSearch();
  };

  const rootError = errors.root?.message;

  return (
    <section
      aria-label="Форма пошуку в електронному каталозі"
      className={styles.cardSurface}
    >
      <form onSubmit={handleSubmit(onSubmitSearch)} noValidate>
        <div className={styles.topFiltersRow}>
          <FormField
            label="Вид ресурсу"
            htmlFor="catalog-resourceType"
            error={errors.resourceType?.message}
          >
            <Select
              id="catalog-resourceType"
              aria-invalid={Boolean(errors.resourceType)}
              {...register("resourceType")}
            >
              {config.resourceTypes.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </FormField>

          <div className="flex min-h-[2.375rem] items-center gap-2.5 pt-1">
            <Checkbox
              id="catalog-onlyElectronic"
              {...register("onlyElectronic")}
            />
            <label
              htmlFor="catalog-onlyElectronic"
              className="cursor-pointer select-none text-[0.9375rem] font-medium text-foreground"
            >
              Електронна бібліотека
            </label>
          </div>
        </div>

        <div className={styles.fieldsGrid}>
          {config.fields.map((field) => {
            const fieldError = errors.fields?.[field.key]?.message;
            const inputId = `catalog-field-${field.key}`;

            return (
              <FormField
                key={field.key}
                label={field.label}
                htmlFor={inputId}
                error={fieldError}
                className={field.wide ? styles.wideField : undefined}
              >
                {field.type === "select" ? (
                  <Select
                    id={inputId}
                    aria-invalid={Boolean(fieldError)}
                    {...register(`fields.${field.key}`)}
                  >
                    {config.storageLocations.map((loc) => (
                      <option key={loc.value || "__all__"} value={loc.value}>
                        {loc.label}
                      </option>
                    ))}
                  </Select>
                ) : (
                  <Input
                    id={inputId}
                    type="text"
                    placeholder={field.placeholder ?? ""}
                    aria-invalid={Boolean(fieldError)}
                    {...register(`fields.${field.key}`)}
                  />
                )}
              </FormField>
            );
          })}
        </div>

        {rootError && (
          <div
            role="alert"
            className="mt-4 rounded-[var(--radius)] border border-[var(--btn-danger-text)]/30 bg-[var(--btn-danger-bg)] px-3.5 py-2.5 text-[0.875rem] font-medium text-[var(--btn-danger-text)]"
          >
            {rootError}
          </div>
        )}

        <div className={styles.actionsRow}>
          <Button
            type="submit"
            size="lg"
            disabled={isSearching}
            className={`${styles.actionButton} cursor-pointer px-4 text-[0.9375rem]`}
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            {isSearching ? "Пошук..." : "Пошук"}
          </Button>

          <Button
            type="button"
            variant="secondary"
            size="lg"
            onClick={handleReset}
            disabled={isSearching}
            className={`${styles.actionButton} cursor-pointer px-4 text-[0.9375rem]`}
          >
            <Eraser className="h-4 w-4" aria-hidden="true" />
            Очистити
          </Button>

          <a
            href={READER_REQUEST_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={`${styles.actionButton} inline-flex min-h-[2.5rem] items-center justify-center gap-2 rounded-[var(--radius)] border border-border bg-[var(--accent-color5)] px-4 py-2 text-[0.9375rem] font-medium text-white no-underline transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/40`}
          >
            <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Читацький запит</span>
          </a>
        </div>
      </form>
    </section>
  );
}
