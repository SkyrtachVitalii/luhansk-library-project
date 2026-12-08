-- Backfill publishedAt for existing published/archived-imported posts
UPDATE "Post"
SET "publishedAt" = "createdAt"
WHERE "publishedAt" IS NULL AND "status" = 'published';

-- CreateIndex
CREATE INDEX "Post_status_lang_publishedAt_idx" ON "Post"("status", "lang", "publishedAt" DESC);

-- CreateIndex
CREATE INDEX "Post_status_showOnHome_lang_publishedAt_idx" ON "Post"("status", "showOnHome", "lang", "publishedAt" DESC);

-- CreateIndex
CREATE INDEX "Post_status_category_lang_publishedAt_idx" ON "Post"("status", "category", "lang", "publishedAt" DESC);
