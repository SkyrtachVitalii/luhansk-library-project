import React from "react";
import Image from "next/image";
import {
  AlertTriangle,
  ExternalLink,
  FileText,
  Info,
  Lightbulb,
  ShieldAlert,
} from "lucide-react";
import {
  BlockAnimationPreset,
  CalloutVariant,
  CtaButtonVariant,
  isCloudinaryUrl,
  PostSlide,
  SliderEffect,
  TiptapDoc,
  TiptapMark,
  TiptapNode,
} from "@/types";
import PostSlider from "../PostSlider/PostSlider";
import AnimatedBlock from "./AnimatedBlock";
import styles from "./PostContentRenderer.module.scss";

interface PostContentRendererProps {
  doc: TiptapDoc;
  className?: string;
}

const isSafeHref = (rawUrl: unknown, allowMailtoTel = true): string | null => {
  if (typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  for (let i = 0; i < trimmed.length; i += 1) {
    const code = trimmed.charCodeAt(i);
    if (code <= 31 || code === 127) return null;
  }

  if (trimmed.startsWith("/")) {
    return trimmed.startsWith("//") ? null : trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return trimmed;
    }
    if (
      allowMailtoTel &&
      (parsed.protocol === "mailto:" || parsed.protocol === "tel:")
    ) {
      return trimmed;
    }
    return null;
  } catch {
    return null;
  }
};

const toYoutubeEmbedUrl = (rawUrl: unknown): string | null => {
  if (typeof rawUrl !== "string") return null;
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.toLowerCase();
    let videoId = "";

    if (host === "youtu.be") {
      videoId = parsed.pathname.replace(/^\//, "").split("/")[0] ?? "";
    } else if (
      host === "youtube.com" ||
      host === "www.youtube.com" ||
      host === "m.youtube.com" ||
      host === "youtube-nocookie.com" ||
      host === "www.youtube-nocookie.com"
    ) {
      if (parsed.pathname === "/watch") {
        videoId = parsed.searchParams.get("v") ?? "";
      } else if (parsed.pathname.startsWith("/embed/")) {
        videoId = parsed.pathname.split("/")[2] ?? "";
      } else if (parsed.pathname.startsWith("/shorts/")) {
        videoId = parsed.pathname.split("/")[2] ?? "";
      }
    }

    if (!/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
      return null;
    }

    return `https://www.youtube-nocookie.com/embed/${videoId}`;
  } catch {
    return null;
  }
};

const getTextAlignStyle = (
  attrs?: Record<string, unknown>,
): React.CSSProperties | undefined => {
  const align = attrs?.textAlign;
  if (
    align === "left" ||
    align === "center" ||
    align === "right" ||
    align === "justify"
  ) {
    return { textAlign: align };
  }
  return undefined;
};

const getAnimationPreset = (
  attrs?: Record<string, unknown>,
): BlockAnimationPreset => {
  const anim = attrs?.animation;
  if (
    anim === "fade-up" ||
    anim === "fade-in" ||
    anim === "slide-left" ||
    anim === "scale-in"
  ) {
    return anim;
  }
  return "none";
};

function renderMarks(
  text: string,
  marks: TiptapMark[] | undefined,
  key: string,
): React.ReactNode {
  if (!marks || marks.length === 0) {
    return <React.Fragment key={key}>{text}</React.Fragment>;
  }

  let current: React.ReactNode = text;

  for (let i = 0; i < marks.length; i += 1) {
    const mark = marks[i];
    const markKey = `${key}-m${i}`;

    if (mark.type === "bold") {
      current = <strong key={markKey}>{current}</strong>;
    } else if (mark.type === "italic") {
      current = <em key={markKey}>{current}</em>;
    } else if (mark.type === "underline") {
      current = <u key={markKey}>{current}</u>;
    } else if (mark.type === "strike") {
      current = <s key={markKey}>{current}</s>;
    } else if (mark.type === "code") {
      current = (
        <code key={markKey} className={styles.inlineCode}>
          {current}
        </code>
      );
    } else if (mark.type === "highlight") {
      const bg =
        typeof mark.attrs?.color === "string" ? mark.attrs.color : "#fef08a";
      current = (
        <mark
          key={markKey}
          className={styles.highlight}
          style={{ backgroundColor: bg }}
        >
          {current}
        </mark>
      );
    } else if (mark.type === "textStyle") {
      const style: React.CSSProperties = {};
      if (typeof mark.attrs?.fontFamily === "string" && mark.attrs.fontFamily) {
        style.fontFamily = mark.attrs.fontFamily;
      }
      if (typeof mark.attrs?.fontSize === "string" && mark.attrs.fontSize) {
        style.fontSize = mark.attrs.fontSize;
      }
      if (typeof mark.attrs?.color === "string" && mark.attrs.color) {
        style.color = mark.attrs.color;
      }
      current = (
        <span key={markKey} style={style}>
          {current}
        </span>
      );
    } else if (mark.type === "link") {
      const safeHref = isSafeHref(mark.attrs?.href, true);
      if (safeHref) {
        const isExternal = safeHref.startsWith("http");
        current = (
          <a
            key={markKey}
            href={safeHref}
            target={isExternal ? "_blank" : undefined}
            rel={isExternal ? "noopener noreferrer" : undefined}
            className={styles.link}
          >
            {current}
          </a>
        );
      }
    }
  }

  return current;
}

const CALLOUT_ICONS: Record<CalloutVariant, React.ReactNode> = {
  info: <Info size={20} />,
  tip: <Lightbulb size={20} />,
  warning: <AlertTriangle size={20} />,
  important: <ShieldAlert size={20} />,
};

function renderNode(node: TiptapNode, key: string): React.ReactNode {
  const children = (node.content ?? []).map((child, idx) =>
    renderNode(child, `${key}-${idx}`),
  );

  const wrapAnimation = (element: React.ReactNode) => {
    const preset = getAnimationPreset(node.attrs);
    if (preset === "none") return element;
    return (
      <AnimatedBlock key={`${key}-anim`} animation={preset}>
        {element}
      </AnimatedBlock>
    );
  };

  switch (node.type) {
    case "doc":
      return <React.Fragment key={key}>{children}</React.Fragment>;

    case "text":
      return renderMarks(node.text ?? "", node.marks, key);

    case "hardBreak":
      return <br key={key} />;

    case "paragraph":
      return wrapAnimation(
        <p key={key} style={getTextAlignStyle(node.attrs)}>
          {children.length > 0 ? children : <br />}
        </p>,
      );

    case "heading": {
      const level = Number(node.attrs?.level ?? 2);
      const style = getTextAlignStyle(node.attrs);
      const heading =
        level === 1 ? (
          <h1 key={key} style={style}>
            {children}
          </h1>
        ) : level === 3 ? (
          <h3 key={key} style={style}>
            {children}
          </h3>
        ) : level === 4 ? (
          <h4 key={key} style={style}>
            {children}
          </h4>
        ) : (
          <h2 key={key} style={style}>
            {children}
          </h2>
        );
      return wrapAnimation(heading);
    }

    case "bulletList":
      return (
        <ul key={key} className={styles.bulletList}>
          {children}
        </ul>
      );

    case "orderedList":
      return (
        <ol
          key={key}
          start={typeof node.attrs?.start === "number" ? node.attrs.start : undefined}
          className={styles.orderedList}
        >
          {children}
        </ol>
      );

    case "listItem":
      return <li key={key}>{children}</li>;

    case "taskList":
      return (
        <ul key={key} className={styles.taskList}>
          {children}
        </ul>
      );

    case "taskItem": {
      const checked = Boolean(node.attrs?.checked);
      return (
        <li key={key} className={styles.taskItem}>
          <input
            type="checkbox"
            checked={checked}
            readOnly
            aria-label="Пункт списку завдань"
            className={styles.taskCheckbox}
          />
          <div className={styles.taskBody}>{children}</div>
        </li>
      );
    }

    case "blockquote":
      return wrapAnimation(
        <blockquote key={key} className={styles.blockquote}>
          {children}
        </blockquote>,
      );

    case "horizontalRule":
      return <hr key={key} className={styles.divider} />;

    case "codeBlock":
      return (
        <pre key={key} className={styles.codeBlock}>
          <code>{children}</code>
        </pre>
      );

    case "table":
      return (
        <div key={key} className={styles.tableScroll}>
          <table className={styles.table}>
            <tbody>{children}</tbody>
          </table>
        </div>
      );

    case "tableRow":
      return <tr key={key}>{children}</tr>;

    case "tableHeader": {
      const colspan =
        typeof node.attrs?.colspan === "number" ? node.attrs.colspan : undefined;
      const rowspan =
        typeof node.attrs?.rowspan === "number" ? node.attrs.rowspan : undefined;
      return (
        <th key={key} colSpan={colspan} rowSpan={rowspan}>
          {children}
        </th>
      );
    }

    case "tableCell": {
      const colspan =
        typeof node.attrs?.colspan === "number" ? node.attrs.colspan : undefined;
      const rowspan =
        typeof node.attrs?.rowspan === "number" ? node.attrs.rowspan : undefined;
      return (
        <td key={key} colSpan={colspan} rowSpan={rowspan}>
          {children}
        </td>
      );
    }

    case "image": {
      const src = isSafeHref(node.attrs?.src, false);
      if (!src) return null;
      const alt = typeof node.attrs?.alt === "string" ? node.attrs.alt : "";
      const caption =
        typeof node.attrs?.title === "string" ? node.attrs.title : "";
      return wrapAnimation(
        <figure key={key} className={styles.imageFigure}>
          <Image
            src={src}
            alt={alt || caption || "Ілюстрація до матеріалу"}
            width={1200}
            height={750}
            className={styles.inlineImage}
            unoptimized={!isCloudinaryUrl(src)}
          />
          {caption ? <figcaption>{caption}</figcaption> : null}
        </figure>,
      );
    }

    case "youtube": {
      const embedUrl = toYoutubeEmbedUrl(node.attrs?.src);
      if (!embedUrl) return null;
      return wrapAnimation(
        <div key={key} className={styles.youtubeWrapper}>
          <iframe
            src={embedUrl}
            title="YouTube відео"
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>,
      );
    }

    case "inlineSlider": {
      const slides = Array.isArray(node.attrs?.slides)
        ? (node.attrs.slides as PostSlide[])
        : [];
      if (slides.length === 0) return null;
      const effect =
        typeof node.attrs?.effect === "string"
          ? (node.attrs.effect as SliderEffect)
          : "slide";
      const autoplay = Boolean(node.attrs?.autoplay);
      const autoplayDelayMs =
        typeof node.attrs?.autoplayDelayMs === "number"
          ? node.attrs.autoplayDelayMs
          : 4000;

      return wrapAnimation(
        <PostSlider
          key={key}
          slides={slides}
          effect={effect}
          autoplay={autoplay}
          autoplayDelayMs={autoplayDelayMs}
          variant="inline"
        />,
      );
    }

    case "linkPreview": {
      const url = isSafeHref(node.attrs?.url, false);
      if (!url) return null;
      const title =
        typeof node.attrs?.title === "string" && node.attrs.title
          ? node.attrs.title
          : url;
      const description =
        typeof node.attrs?.description === "string"
          ? node.attrs.description
          : "";
      const image = isSafeHref(node.attrs?.image, false);
      const siteName =
        typeof node.attrs?.siteName === "string" ? node.attrs.siteName : "";

      return wrapAnimation(
        <a
          key={key}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.linkPreviewCard}
        >
          <div className={styles.linkPreviewBody}>
            {siteName ? (
              <span className={styles.linkPreviewSite}>
                <ExternalLink size={13} />
                {siteName}
              </span>
            ) : null}
            <strong className={styles.linkPreviewTitle}>{title}</strong>
            {description ? (
              <p className={styles.linkPreviewDesc}>{description}</p>
            ) : null}
          </div>
          {image ? (
            <div className={styles.linkPreviewThumb}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={image}
                alt={title}
                loading="lazy"
                referrerPolicy="no-referrer"
              />
            </div>
          ) : null}
        </a>,
      );
    }

    case "callout": {
      const variant =
        node.attrs?.variant === "tip" ||
        node.attrs?.variant === "warning" ||
        node.attrs?.variant === "important"
          ? (node.attrs.variant as CalloutVariant)
          : "info";

      return wrapAnimation(
        <aside key={key} className={`${styles.callout} ${styles[`callout_${variant}`]}`}>
          <span className={styles.calloutIcon}>{CALLOUT_ICONS[variant]}</span>
          <div className={styles.calloutContent}>{children}</div>
        </aside>,
      );
    }

    case "accordion": {
      const title =
        typeof node.attrs?.title === "string" && node.attrs.title
          ? node.attrs.title
          : "Детальніше";

      return wrapAnimation(
        <details key={key} className={styles.accordion}>
          <summary className={styles.accordionSummary}>{title}</summary>
          <div className={styles.accordionBody}>{children}</div>
        </details>,
      );
    }

    case "ctaButton": {
      const href = isSafeHref(node.attrs?.href, true);
      if (!href) return null;
      const label =
        typeof node.attrs?.label === "string" && node.attrs.label
          ? node.attrs.label
          : "Перейти";
      const variant: CtaButtonVariant =
        node.attrs?.variant === "secondary" || node.attrs?.variant === "outline"
          ? node.attrs.variant
          : "primary";
      const align =
        node.attrs?.align === "center" || node.attrs?.align === "right"
          ? node.attrs.align
          : "left";
      const openInNewTab = node.attrs?.openInNewTab !== false;

      return wrapAnimation(
        <div
          key={key}
          className={styles.ctaRow}
          style={{ textAlign: align }}
        >
          <a
            href={href}
            target={openInNewTab && href.startsWith("http") ? "_blank" : undefined}
            rel={
              openInNewTab && href.startsWith("http")
                ? "noopener noreferrer"
                : undefined
            }
            className={`${styles.ctaButton} ${styles[`cta_${variant}`]}`}
          >
            {label}
          </a>
        </div>,
      );
    }

    case "documentCard": {
      const url = isSafeHref(node.attrs?.url, false);
      if (!url) return null;
      const title =
        typeof node.attrs?.title === "string" && node.attrs.title
          ? node.attrs.title
          : "Документ";
      const description =
        typeof node.attrs?.description === "string"
          ? node.attrs.description
          : "";
      const fileLabel =
        typeof node.attrs?.fileLabel === "string" && node.attrs.fileLabel
          ? node.attrs.fileLabel
          : "PDF";

      return wrapAnimation(
        <a
          key={key}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.documentCard}
        >
          <div className={styles.documentIcon}>
            <FileText size={24} />
          </div>
          <div className={styles.documentInfo}>
            <span className={styles.documentBadge}>{fileLabel}</span>
            <strong className={styles.documentTitle}>{title}</strong>
            {description ? (
              <p className={styles.documentDesc}>{description}</p>
            ) : null}
          </div>
          <ExternalLink size={18} className={styles.documentAction} />
        </a>,
      );
    }

    default:
      return <React.Fragment key={key}>{children}</React.Fragment>;
  }
}

export default function PostContentRenderer({
  doc,
  className = "",
}: PostContentRendererProps) {
  if (!doc || doc.type !== "doc") {
    return null;
  }

  return (
    <div className={`content-body ${styles.rendererRoot} ${className}`.trim()}>
      {(doc.content ?? []).map((node, idx) => renderNode(node, `node-${idx}`))}
    </div>
  );
}
