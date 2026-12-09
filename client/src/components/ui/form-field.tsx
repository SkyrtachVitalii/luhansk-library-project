"use client";

import * as React from "react";
import { Field as FieldPrimitive } from "@base-ui/react/field";
import { cn } from "@/lib/utils";

export interface FormFieldProps {
  label: string;
  htmlFor?: string;
  error?: string;
  description?: string;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}

function FormField({
  label,
  htmlFor,
  error,
  description,
  required = false,
  className,
  children,
}: Readonly<FormFieldProps>) {
  return (
    <FieldPrimitive.Root
      invalid={Boolean(error)}
      data-slot="form-field"
      className={cn("flex min-w-0 flex-col gap-1.5", className)}
    >
      <FieldPrimitive.Label
        htmlFor={htmlFor}
        className="text-[0.875rem] font-semibold leading-[1.35] text-foreground break-words"
      >
        {label}
        {required && (
          <span aria-hidden="true" className="ml-0.5 text-destructive">
            *
          </span>
        )}
      </FieldPrimitive.Label>

      {children}

      {description && !error && (
        <FieldPrimitive.Description className="text-[0.75rem] leading-[1.4] text-muted-foreground">
          {description}
        </FieldPrimitive.Description>
      )}

      {error && (
        <p
          role="alert"
          className="text-[0.8125rem] font-medium leading-[1.35] text-[var(--btn-danger-text)] break-words"
        >
          {error}
        </p>
      )}
    </FieldPrimitive.Root>
  );
}

export { FormField };
