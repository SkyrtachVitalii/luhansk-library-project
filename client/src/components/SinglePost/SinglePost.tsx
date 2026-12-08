import React from "react";
import Link from "next/link";
import Image from "next/image";
import { Calendar, Tag, User as UserIcon } from "lucide-react";
import {
  IPost,
  isCloudinaryUrl,
  POST_CATEGORY_LABELS,
} from "@/types";
import SingleOldPost from "../SingleOldPost/SingleOldPost";
import PostSlider from "../PostSlider/PostSlider";
import PostContentRenderer from "../PostContentRenderer/PostContentRenderer";
import styles from "./SinglePost.module.scss";

interface SinglePostProps {
  post: IPost;
}

export default function SinglePost({ post }: SinglePostProps) {
  const isModernTiptap =
    post.contentFormat === "tiptap_json" &&
    post.contentJson &&
    post.contentJson.type === "doc";

  const visibleTags = (post.tags ?? []).filter(
    (tag) => tag.trim().toLowerCase() !== "archive",
  );

  if (!isModernTiptap || !post.contentJson) {
    return (
      <div className={styles.legacyWrapper}>
        <SingleOldPost post={post} />
        {visibleTags.length > 0 ? (
          <div className={styles.tagsRow}>
            <span className={styles.tagsLabel}>
              <Tag size={15} /> Теги:
            </span>
            {visibleTags.map((tag) => (
              <Link
                key={tag}
                href={`/tag/${encodeURIComponent(tag)}`}
                className={styles.tagChip}
              >
                #{tag}
              </Link>
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  const cover = post.coverConfig;
  const showCoverInPost = cover?.showInPost !== false;
  const displayDate = post.publishedAt || post.createdAt;
  const categoryLabel =
    POST_CATEGORY_LABELS[post.category] ?? post.category;

  return (
    <article className={styles.article}>
      <header className={styles.header}>
        <div className={styles.metaRow}>
          <span className={styles.categoryBadge}>{categoryLabel}</span>
          <span className={styles.metaItem}>
            <Calendar size={14} />
            {new Date(displayDate).toLocaleDateString("uk-UA")}
          </span>
          {post.author ? (
            <span className={styles.metaItem}>
              <UserIcon size={14} />
              {post.author}
            </span>
          ) : null}
        </div>
        <h1 className={styles.title}>{post.title}</h1>
      </header>

      {showCoverInPost &&
      cover?.mode === "slider" &&
      cover.slides &&
      cover.slides.length > 0 ? (
        <PostSlider
          slides={cover.slides}
          effect={cover.effect ?? "slide"}
          autoplay={Boolean(cover.autoplay)}
          autoplayDelayMs={cover.autoplayDelayMs ?? 4500}
          variant="hero"
        />
      ) : null}

      {showCoverInPost &&
      cover?.mode !== "none" &&
      cover?.mode !== "slider" &&
      (cover?.imageUrl || post.imageUrl) ? (
        <div className={styles.heroImageBox}>
          <Image
            src={cover?.imageUrl || post.imageUrl}
            alt={cover?.imageAlt || post.title}
            width={1200}
            height={458}
            priority
            sizes="(max-width: 768px) 100vw, 1200px"
            className={styles.heroImage}
            unoptimized={!isCloudinaryUrl(cover?.imageUrl || post.imageUrl)}
          />
        </div>
      ) : null}

      <PostContentRenderer doc={post.contentJson} />

      {visibleTags.length > 0 ? (
        <footer className={styles.tagsRow}>
          <span className={styles.tagsLabel}>
            <Tag size={15} /> Теги:
          </span>
          {visibleTags.map((tag) => (
            <Link
              key={tag}
              href={`/tag/${encodeURIComponent(tag)}`}
              className={styles.tagChip}
            >
              #{tag}
            </Link>
          ))}
        </footer>
      ) : null}
    </article>
  );
}
