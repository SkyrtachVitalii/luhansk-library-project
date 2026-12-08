import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNodeViewProps } from "@tiptap/react";
import CtaButtonNodeView from "./CtaButtonNodeView";

jest.mock("@tiptap/react", () => ({
  NodeViewWrapper: ({
    children,
    className,
  }: {
    children: React.ReactNode;
    className?: string;
  }) => <div className={className}>{children}</div>,
}));

const makeProps = (
  attrs: Record<string, unknown> = {},
  overrides: Partial<ReactNodeViewProps> = {},
): ReactNodeViewProps =>
  ({
    node: {
      attrs: {
        label: "Дізнатися більше",
        href: "https://",
        variant: "primary",
        align: "left",
        openInNewTab: true,
        ...attrs,
      },
    },
    updateAttributes: jest.fn(),
    deleteNode: jest.fn(),
    selected: false,
    ...overrides,
  }) as unknown as ReactNodeViewProps;

describe("CtaButtonNodeView", () => {
  it("renders labeled inputs and updates attributes on input changes", () => {
    const props = makeProps({
      label: "Реєстрація",
      href: "https://library.lg.ua",
    });

    render(<CtaButtonNodeView {...props} />);

    const labelInput = screen.getByLabelText("Текст кнопки");
    const hrefInput = screen.getByLabelText("Посилання (URL)");

    expect(labelInput).toHaveValue("Реєстрація");
    expect(hrefInput).toHaveValue("https://library.lg.ua");

    fireEvent.change(labelInput, { target: { value: "Увійти" } });
    expect(props.updateAttributes).toHaveBeenCalledWith({ label: "Увійти" });

    fireEvent.change(hrefInput, { target: { value: "/e-catalog" } });
    expect(props.updateAttributes).toHaveBeenCalledWith({ href: "/e-catalog" });

    fireEvent.change(screen.getByLabelText("Стиль кнопки"), {
      target: { value: "outline" },
    });
    expect(props.updateAttributes).toHaveBeenCalledWith({ variant: "outline" });

    fireEvent.change(screen.getByLabelText("Вирівнювання кнопки"), {
      target: { value: "center" },
    });
    expect(props.updateAttributes).toHaveBeenCalledWith({ align: "center" });
  });

  it("updates live CTA preview text, variant class, alignment, and target indicator", () => {
    const initialProps = makeProps({
      label: "Читати зараз",
      href: "https://library.lg.ua/news",
      variant: "primary",
      align: "left",
      openInNewTab: true,
    });

    const { rerender } = render(<CtaButtonNodeView {...initialProps} />);

    expect(screen.getByTestId("cta-preview-button")).toHaveTextContent(
      "Читати зараз",
    );
    expect(screen.getByTestId("cta-preview-button").className).toContain(
      "ctaPreview_primary",
    );
    expect(screen.getByTestId("cta-preview-canvas")).toHaveStyle({
      textAlign: "left",
    });
    expect(screen.getByText(/Нова вкладка/)).toBeInTheDocument();

    rerender(
      <CtaButtonNodeView
        {...makeProps({
          label: "Перейти в каталог",
          href: "/e-catalog",
          variant: "outline",
          align: "center",
          openInNewTab: false,
        })}
      />,
    );

    expect(screen.getByTestId("cta-preview-button")).toHaveTextContent(
      "Перейти в каталог",
    );
    expect(screen.getByTestId("cta-preview-button").className).toContain(
      "ctaPreview_outline",
    );
    expect(screen.getByTestId("cta-preview-canvas")).toHaveStyle({
      textAlign: "center",
    });
    expect(screen.getByText(/Поточна вкладка/)).toBeInTheDocument();

    rerender(
      <CtaButtonNodeView
        {...makeProps({
          label: "Детальніше",
          href: "/about",
          variant: "secondary",
          align: "right",
          openInNewTab: true,
        })}
      />,
    );

    expect(screen.getByTestId("cta-preview-button").className).toContain(
      "ctaPreview_secondary",
    );
    expect(screen.getByTestId("cta-preview-canvas")).toHaveStyle({
      textAlign: "right",
    });
  });

  it("shows validation hint for incomplete URL and hides it for valid URLs", () => {
    const { rerender } = render(
      <CtaButtonNodeView {...makeProps({ href: "https://" })} />,
    );

    expect(
      screen.getByText(/Вкажіть коректне посилання/i),
    ).toBeInTheDocument();

    rerender(
      <CtaButtonNodeView
        {...makeProps({ href: "https://library.lg.ua/news" })}
      />,
    );
    expect(
      screen.queryByText(/Вкажіть коректне посилання/i),
    ).toBeNull();

    rerender(<CtaButtonNodeView {...makeProps({ href: "/e-catalog" })} />);
    expect(
      screen.queryByText(/Вкажіть коректне посилання/i),
    ).toBeNull();
  });

  it("calls deleteNode when clicking delete button", () => {
    const props = makeProps();
    render(<CtaButtonNodeView {...props} />);

    fireEvent.click(screen.getByRole("button", { name: /Видалити/i }));
    expect(props.deleteNode).toHaveBeenCalledTimes(1);
  });
});
