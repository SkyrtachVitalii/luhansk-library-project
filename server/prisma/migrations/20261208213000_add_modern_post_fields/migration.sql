-- CreateEnum
CREATE TYPE "PostStatus" AS ENUM ('draft', 'published', 'archived');

-- CreateEnum
CREATE TYPE "PostContentFormat" AS ENUM ('legacy_html', 'tiptap_json');

-- AlterTable
ALTER TABLE "Post"
ADD COLUMN "slug" TEXT,
ADD COLUMN "contentFormat" "PostContentFormat" NOT NULL DEFAULT 'legacy_html',
ADD COLUMN "contentJson" JSONB,
ADD COLUMN "coverConfig" JSONB,
ADD COLUMN "status" "PostStatus" NOT NULL DEFAULT 'published',
ADD COLUMN "showOnHome" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "publishedAt" TIMESTAMP(3),
ADD COLUMN "authorId" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "Post_slug_key" ON "Post"("slug");

-- CreateIndex
CREATE INDEX "Post_status_lang_createdAt_idx" ON "Post"("status", "lang", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "Post_status_showOnHome_lang_createdAt_idx" ON "Post"("status", "showOnHome", "lang", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "Post_status_category_lang_createdAt_idx" ON "Post"("status", "category", "lang", "createdAt" DESC);

-- AddForeignKey
ALTER TABLE "Post"
ADD CONSTRAINT "Post_authorId_fkey"
FOREIGN KEY ("authorId") REFERENCES "User"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
