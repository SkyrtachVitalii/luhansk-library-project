"use client";

interface AdminChunkFallbackProps {
  label?: string;
}

export default function AdminChunkFallback({
  label = "Завантаження модуля...",
}: Readonly<AdminChunkFallbackProps>) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="p-4 text-sm text-[var(--muted-foreground)]"
    >
      {label}
    </div>
  );
}
