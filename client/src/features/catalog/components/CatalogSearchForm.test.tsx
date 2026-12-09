import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { FALLBACK_CATALOG_CONFIG } from "../constants/catalog-defaults";
import { createEmptySearchValues } from "../schemas/catalog-search.schema";
import CatalogSearchForm from "./CatalogSearchForm";

describe("CatalogSearchForm", () => {
  const defaultValues = createEmptySearchValues(FALLBACK_CATALOG_CONFIG.fields);

  it("renders all Ukrainian labels including Місце роботи автора and Читацький запит link", () => {
    render(
      <CatalogSearchForm
        config={FALLBACK_CATALOG_CONFIG}
        defaultValues={defaultValues}
        isSearching={false}
        onSubmitSearch={jest.fn()}
        onClearSearch={jest.fn()}
      />,
    );

    expect(screen.getByLabelText("Вид ресурсу")).toBeInTheDocument();
    expect(screen.getByLabelText("Електронна бібліотека")).toBeInTheDocument();
    expect(screen.getByLabelText("Шифр зберігання")).toBeInTheDocument();
    expect(screen.getByLabelText("Назва")).toBeInTheDocument();
    expect(screen.getByLabelText("Місце роботи автора")).toBeInTheDocument();

    const readerRequestLink = screen.getByRole("link", {
      name: /Читацький запит/i,
    });
    expect(readerRequestLink).toHaveAttribute(
      "href",
      "https://forms.gle/CVhBqxhAtiiodvZP9",
    );
  });

  it("shows root validation error when submitting empty form", async () => {
    const onSubmitSearch = jest.fn();
    render(
      <CatalogSearchForm
        config={FALLBACK_CATALOG_CONFIG}
        defaultValues={defaultValues}
        isSearching={false}
        onSubmitSearch={onSubmitSearch}
        onClearSearch={jest.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /^Пошук$/i }));

    expect(
      await screen.findByText(/Заповніть хоча б одне поле пошуку/i),
    ).toBeInTheDocument();
    expect(onSubmitSearch).not.toHaveBeenCalled();
  });

  it("submits valid wildcard query and clears form on Очистити", async () => {
    const onSubmitSearch = jest.fn();
    const onClearSearch = jest.fn();

    render(
      <CatalogSearchForm
        config={FALLBACK_CATALOG_CONFIG}
        defaultValues={defaultValues}
        isSearching={false}
        onSubmitSearch={onSubmitSearch}
        onClearSearch={onClearSearch}
      />,
    );

    const titleInput = screen.getByLabelText("Назва") as HTMLInputElement;
    fireEvent.change(titleInput, { target: { value: "*історія*" } });
    fireEvent.click(screen.getByRole("button", { name: /^Пошук$/i }));

    await waitFor(() => {
      expect(onSubmitSearch).toHaveBeenCalledTimes(1);
    });
    expect(onSubmitSearch.mock.calls[0][0].fields["203"]).toBe("*історія*");

    fireEvent.click(screen.getByRole("button", { name: /Очистити/i }));
    expect(titleInput.value).toBe("");
    expect(onClearSearch).toHaveBeenCalledTimes(1);
  });
});
