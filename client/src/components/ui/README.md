# UI Primitives (`client/src/components/ui`)

Гібридні базові компоненти інтерфейсу на базі **@base-ui/react**, **shadcn**-патернів, **Tailwind CSS** та спільних CSS-змінних теми з `globals.scss` (`:root`, `.dark`, `body.theme-grayscale`). Усі розміри використовують `rem`/`em` для коректного масштабування шрифту (`60%–200%`).

- `button.tsx` — кнопки з варіантами `cva` (`default`, `outline`, `secondary`, `ghost`, `destructive`, `link`).
- `input.tsx` — стилізований `@base-ui/react/input` з підтримкою `aria-invalid` та фокус-кілець.
- `select.tsx` — доступний `<select>` із іконкою стрілки, сумісний із `react-hook-form` (`register`).
- `checkbox.tsx` — доступний чекбокс на змінних теми, сумісний із `react-hook-form`.
- `form-field.tsx` — обгортка `@base-ui/react/field` (`Label`, `Description`, `Error` із `role="alert"`).
- `badge.tsx` — компактні статусні мітки (`default`, `secondary`, `outline`, `destructive`, `info`).
- `tabs.tsx` — вкладки на базі `@base-ui/react/tabs` з адаптивним переносом на вузьких екранах.
- `dialog.tsx` — модальне вікно на базі `@base-ui/react/dialog`, адаптоване до ширини від `360px`.
- `dropdown-menu.tsx`, `sheet.tsx` — випадаючі меню та висувні панелі для навігації.
