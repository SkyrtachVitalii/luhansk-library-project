// client/src/components/PostList/PostList.tsx
"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { getPostUrl, IPost, isCloudinaryUrl } from "@/types";
import styles from "./PostList.module.scss";
import SafeHTML from "../SafeHTML/SafeHTML";
import PostSlider from "../PostSlider/PostSlider";

interface PostListProps {
  posts: IPost[];
}

export default function PostList({ posts }: PostListProps) {
  if (!posts || posts.length === 0) {
    return (
      <div className="text-center p-8 text-gray-500">
        Список постів порожній.
      </div>
    );
  }

  return (
    <div className={styles.postsContainer}>
      {posts.map((post: IPost, index: number) => {
        const isArchived =
          post.contentFormat === "legacy_html" ||
          (post.contentFormat === undefined && post.tags?.includes("archive"));
        const postUrl = getPostUrl(post);
        const cover = post.coverConfig;
        const showBanner = cover?.showInList !== false;

        const visibleTags = (post.tags ?? []).filter(
          (tag) => tag.trim().toLowerCase() !== "archive",
        );

        const renderMedia = () => {
          if (!showBanner) return null;

          if (
            cover?.mode === "slider" &&
            cover.slides &&
            cover.slides.length > 0
          ) {
            return (
              <PostSlider
                slides={cover.slides}
                effect={cover.effect ?? "slide"}
                autoplay={Boolean(cover.autoplay)}
                autoplayDelayMs={cover.autoplayDelayMs ?? 4500}
                variant="card"
              />
            );
          }

          if (cover?.mode === "none") {
            return null;
          }

          const imageSrc = cover?.imageUrl || post.imageUrl;
          if (imageSrc) {
            return (
              <div className={styles.postImageContainer}>
                <Image
                  src={imageSrc}
                  alt={cover?.imageAlt || post.title}
                  fill
                  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 75vw, 800px"
                  loading={index === 0 ? "eager" : "lazy"}
                  unoptimized={!isCloudinaryUrl(imageSrc)}
                />
              </div>
            );
          }

          if (isArchived) {
            return (
              <div
                className={`${styles.postImageContainer} flex items-center justify-center text-gray-400 bg-gray-100`}
              >
                Немає зображення
              </div>
            );
          }

          return null;
        };

        const excerptText = post.shortDescription?.trim()
          ? post.shortDescription.trim()
          : !isArchived && post.content
            ? post.content.replace(/<[^>]*>?/gm, "").slice(0, 260)
            : "";

        return (
          <article key={post.id} className={styles.postItem}>
            <header className={styles.postHeader}>
              <Link href={postUrl} className={styles.postTitle}>
                {post.title}
              </Link>
              <span className={styles.postDate}>
                {new Date(post.publishedAt || post.createdAt).toLocaleDateString(
                  "uk-UA",
                )}
              </span>
            </header>

            {renderMedia()}

            {isArchived ? (
              <SafeHTML
                className={`${styles.postContent} ${styles.archivedContent}`}
                html={post.shortDescription}
              />
            ) : excerptText ? (
              <p className={styles.modernExcerpt}>{excerptText}</p>
            ) : null}

            {visibleTags.length > 0 ? (
              <div className={styles.postTags}>
                {visibleTags.map((tag) => (
                  <Link
                    key={tag}
                    href={`/tag/${encodeURIComponent(tag)}`}
                    className={styles.postTag}
                  >
                    #{tag}
                  </Link>
                ))}
              </div>
            ) : null}

            <div className={styles.readMoreContainer}>
              <Link href={postUrl} className={styles.readMoreContainer__link}>
                Читати далі →
              </Link>
            </div>
          </article>
        );
      })}
    </div>
  );
}
