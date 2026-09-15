-- Старий сід підставляв oldId = 0 для записів без id, тому в таблиці
-- можуть бути дублікати. Знімаємо їх (залишаючи найстаріший рядок),
-- інакше CREATE UNIQUE INDEX нижче впаде.
UPDATE "Post" p
SET "oldId" = NULL
WHERE p."oldId" IS NOT NULL
  AND p."id" <> (
    SELECT MIN(q."id") FROM "Post" q WHERE q."oldId" = p."oldId"
  );

-- AlterTable
ALTER TABLE "Post" ADD COLUMN     "lang" TEXT NOT NULL DEFAULT 'uk';

-- Переносимо мову з JSON-поля originalData у справжню колонку
UPDATE "Post"
SET "lang" = 'en'
WHERE "originalData" ->> 'lang' = 'en';

-- CreateIndex
CREATE UNIQUE INDEX "Post_oldId_key" ON "Post"("oldId");

-- CreateIndex
CREATE INDEX "Post_createdAt_idx" ON "Post"("createdAt" DESC);

-- CreateIndex
CREATE INDEX "Post_category_lang_createdAt_idx" ON "Post"("category", "lang", "createdAt" DESC);
