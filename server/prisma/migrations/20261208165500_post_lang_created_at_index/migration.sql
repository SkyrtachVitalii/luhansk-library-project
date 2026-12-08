-- Індекс для головної стрічки клієнта (`GET /api/posts?page=1&limit=N&lang=uk` без category)
-- CreateIndex
CREATE INDEX "Post_lang_createdAt_idx" ON "Post"("lang", "createdAt" DESC);
