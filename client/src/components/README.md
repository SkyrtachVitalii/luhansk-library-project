# UI Components (`client/src/components`)

Модуль містить модульні React-компоненти на **SCSS Modules** (`*.module.scss`), утилітах **Tailwind CSS**, примітивах `@base-ui/react` (`ui/`) та анімаціях **GSAP**.

---

## Принципи стилізації та безпеки

1. **CSS-змінні теми:** Усі кольори, фони, рамки та акценти беруться з системних CSS-змінних (`:root` і `.dark` у `globals.scss`), що забезпечує підтримку світлої/темної теми та доступності.
2. **XSS-захист:** Усі компоненти, що рендерять HTML з бази (`SafeHTML` і `SingleOldPost`), пропускають контент через `DOMPurify.sanitize(...)` (`isomorphic-dompurify`) і постпроцесинг `fixLegacyContent`.
3. **GSAP:** Анімації очищують контекст при анмаунті компонента.

---

## Огляд компонентів

| Компонент | Призначення |
| :--- | :--- |
| **`Header/`** | Шапка сайту (`data-site-header="true"` із живим відстеженням `--header-height` через `ResizeObserver`), навігація (включно з роль-залежним пунктом «Адмінпанель» перед «Вийти» для `admin` і `manager` та префіксною підсвіткою `/admin/*`), прокручувана мобільна шторка `Sheet`, перемикач теми (`next-themes`) і панель доступності (`useAccessibility`); перевірка сесії 1 раз на mount + по події `auth-change`. |
| **`Footer/`** & **`FooterColumnMenus/`** | Підвал сайту з трьома колонками меню та контактами. |
| **`Sidebar/`** & **`AsideMenu/`** | Сайдбар віджетів та бічне меню розділів із відстеженням активного маршруту й хешу (`useSyncExternalStore`) та підтримкою `prefetch={item.prefetch}`. |
| **`ContentPage/`** | Спільний серверний каркас для статичних сторінок (підтримує як `PostContentRenderer`, так і `SafeHTML`). |
| **`PostsListPage/`** & **`PostList/`** | Спільний каркас пагінованих списків новин/матеріалів із підтримкою банера, слайдера `PostSlider`, клікабельних тегів та архівного формату. |
| **`PostSlider/`** | Універсальний слайдер на базі **Swiper** для карток стрічки, шапки поста та інлайн-слайдерів у тілі статті. |
| **`PostContentRenderer/`** | Чистий React-рендерер структурованого Tiptap JSON (`AnimatedBlock` на GSAP, таблиці, YouTube `nocookie`, Link Preview, Callout, Accordion, CTA, DocumentCard, `PostSlider`) без залежності від `@tiptap/*`. |
| **`SinglePost/`** | Уніфікований рендер сторінки поста (маршрутизує `tiptap_json` на `PostContentRenderer` + `PostSlider`, а `legacy_html` на `SingleOldPost`). |
| **`SingleOldPost/`** & **`OldCarousel/`** | Санітизований рендер архівної статті з перетворенням старих слайдерів (`carousel\|...` та `.carousel`) в інтерактивну карусель. |
| **`SafeHTML/`** | Санітизований рендер HTML з підтримкою Bootstrap-акордеонів. |
| **`Auth/`** (`LoginModal`) | Модальне вікно входу (відкривається по `#login`). |
| **`RegisterForm/`** | Публічна форма реєстрації нового читача з клієнтською валідацією та GDPR-згодою. |
| **`ComingSoon/`** | Уніфікована сторінка-заглушка для розділів у розробці (v1.1). |
| **`ScrollManager/`** | Глобальний менеджер скролу для переходів між маршрутами (миттєвий скрол угору зі збереженням позиції на `popstate`) і `#hash`-якорів із динамічним урахуванням висоти хедера. |
| **`Preloader/`**, **`Pagination/`**, **`Socials/`**, **`SocialsHelp/`**, **`ToTopBtn/`** | Допоміжні UI-блоки навігації (`Pagination` з `scroll={false}` та header-aware скролом після оновлення сторінки; `ToTopBtn` монтується в `RootLayout` і скролить через `scrollToTop`) та оформлення. |
| **`theme-provider.tsx`** & **`ui/`** | Провайдер тем (`next-themes`) та базові примітиви (`button`, `dropdown-menu`, `sheet`). |
