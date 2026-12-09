import type { CatalogConfigResponse } from "../types/catalog.types";

export const READER_REQUEST_URL = "https://forms.gle/CVhBqxhAtiiodvZP9";

export const FALLBACK_CATALOG_CONFIG: CatalogConfigResponse = {
  connected: false,
  fields: [
    {
      recno: 200,
      key: "200",
      semanticKey: "storage",
      label: "Шифр зберігання",
      type: "select",
      wide: false,
    },
    {
      recno: 201,
      key: "201",
      semanticKey: "invnum",
      label: "Інвентарний номер",
      type: "text",
      wide: false,
      placeholder: "Напр., 12345",
    },
    {
      recno: 202,
      key: "202",
      semanticKey: "author",
      label: "Автор",
      type: "text",
      wide: false,
      placeholder: "Напр., андр*",
    },
    {
      recno: 203,
      key: "203",
      semanticKey: "title",
      label: "Назва",
      type: "text",
      wide: true,
      placeholder: "Напр., *історія*",
    },
    {
      recno: 204,
      key: "204",
      semanticKey: "place",
      label: "Місце видання",
      type: "text",
      wide: false,
      placeholder: "Київ",
    },
    {
      recno: 205,
      key: "205",
      semanticKey: "publisher",
      label: "Видавництво",
      type: "text",
      wide: false,
    },
    {
      recno: 206,
      key: "206",
      semanticKey: "year",
      label: "Рік видання",
      type: "text",
      wide: false,
      placeholder: "2020 або 202*",
    },
    {
      recno: 207,
      key: "207",
      semanticKey: "isbn",
      label: "ISBN/ISSN",
      type: "text",
      wide: false,
      placeholder: "978-966-*",
    },
    {
      recno: 208,
      key: "208",
      semanticKey: "subject",
      label: "Предметна рубрика",
      type: "text",
      wide: false,
      placeholder: "економ*",
    },
    {
      recno: 209,
      key: "209",
      semanticKey: "classification",
      label: "Класифікаційні індекси",
      type: "text",
      wide: false,
    },
    {
      recno: 210,
      key: "210",
      semanticKey: "workplace",
      label: "Місце роботи автора",
      type: "text",
      wide: false,
    },
  ],
  storageLocations: [
    { value: "", label: "Усі фонди (без уточнень)" },
    { value: "МБ", label: "Мандрівна бібліотека" },
  ],
  resourceTypes: [
    { value: "all", label: "без уточнень" },
    { value: "books", label: "Книги та брошури" },
    { value: "articles", label: "Статті та аналітика" },
    { value: "periodicals", label: "Періодичні видання" },
    { value: "dissertations", label: "Автореферати та дисертації" },
    { value: "other", label: "Інші види ресурсів" },
  ],
  sortOptions: [
    { value: "press_marks", label: "Шифр зберігання" },
    { value: "author", label: "Автор" },
    { value: "heading", label: "Назва" },
    { value: "public_year", label: "Рік видання" },
    { value: "volumes", label: "Обсяг" },
  ],
};

export interface CatalogRuleItem {
  number: string;
  paragraphs: string[];
}

export const CATALOG_SEARCH_RULES: readonly CatalogRuleItem[] = [
  {
    number: "1.",
    paragraphs: [
      "Щоб звузити коло пошуку, відповідно до того, що ви хочете знайти чи то книгу, чи то статтю, вам необхідно натиснути на позначку «Вид ресурсу» і обрати один із варіантів.",
    ],
  },
  {
    number: "2.",
    paragraphs: [
      "Аби знайти книгу не варто заповнювати усі дані: інвентарний номер, рік видання, назву видавництва тощо – можна здійснити пошук тільки за назвою книги чи статті, за прізвищем автора чи за предметною рубрикою.",
    ],
  },
  {
    number: "3.",
    paragraphs: [
      "Якщо ви не впевнені або не знаєте точно назву книги, прізвища автора, вагаєтеся у правильному написанні предметної рубрики – можете використовувати функцію усікання пошукового запиту. Для цього використовуються спеціальний символ – *",
      "Наприклад, у пошукове поле «Автор» вводите усічене прізвище ймовірного автора «андр*» (використавши спеціальний символ *) – маємо результати пошуку: Андрусів, Андрухович, Андреева тощо.",
      "Це ж правило можна використовувати для розширення пошукового запиту.",
      "Наприклад, ви шукаєте книгу, де в назві є слово «історія». У пошукове поле «Назва» вводите усічене слово «історія*» – система знайде видання, назва яких починається зі слова «історія»: Історія України-Русі; Історія ГУЛАГу; Історія музики, котру я пережив тощо. Якщо помітити слово «історія» з обох боків: «*історія*», система знайде: Усна історія російсько-української війни; Родинна історія про «добру людину»; Майдан. Нерозказана історія тощо.",
    ],
  },
  {
    number: "4.",
    paragraphs: [
      "Тематичний пошук здійснюється за полем «Предметна рубрика». Сюди треба ввести будь-який тематичний термін, за яким ви хочете відібрати документи в каталозі.",
      "До прикладу, вам потрібні книги з економіки – уведіть у поле слово «економіка».",
      "І пам’ятайте, що тут також можна використовувати правило звужування пошуку (п.1) – для цього додайте додатковий фільтр і отримаєте лише книги з економіки або лише статті за цією темою. Або правило розширення пошуку (п.3). Для цього введіть у пошукове поле усічене слово «економ*» – і ви отримаєте книги з економічної теорії, економіки України, з виробництва, розподілу і споживання товарів та послуг тощо.",
    ],
  },
];
