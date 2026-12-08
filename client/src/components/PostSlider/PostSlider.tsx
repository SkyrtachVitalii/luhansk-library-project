"use client";

import React from "react";
import Image from "next/image";
import { Swiper, SwiperSlide } from "swiper/react";
import {
  A11y,
  Autoplay,
  EffectCards,
  EffectCoverflow,
  EffectFade,
  Keyboard,
  Navigation,
  Pagination,
} from "swiper/modules";
import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/pagination";
import "swiper/css/effect-fade";
import "swiper/css/effect-coverflow";
import "swiper/css/effect-cards";
import { isCloudinaryUrl, PostSlide, SliderEffect } from "@/types";
import styles from "./PostSlider.module.scss";

export interface PostSliderProps {
  slides: PostSlide[];
  effect?: SliderEffect;
  autoplay?: boolean;
  autoplayDelayMs?: number;
  variant?: "card" | "hero" | "inline";
  className?: string;
}

export default function PostSlider({
  slides,
  effect = "slide",
  autoplay = false,
  autoplayDelayMs = 4500,
  variant = "inline",
  className = "",
}: PostSliderProps) {
  const validSlides = slides.filter((slide) => Boolean(slide?.url?.trim()));

  if (validSlides.length === 0) {
    return null;
  }

  const sizes =
    variant === "card"
      ? "(max-width: 768px) 100vw, (max-width: 1200px) 75vw, 800px"
      : "(max-width: 768px) 100vw, 900px";

  if (validSlides.length === 1) {
    const single = validSlides[0];
    return (
      <div
        className={`${styles.sliderWrapper} ${styles[variant]} ${className}`.trim()}
      >
        <div className={styles.slideFrame}>
          <Image
            src={single.url}
            alt={single.alt || single.caption || "Зображення поста"}
            fill
            sizes={sizes}
            className={styles.slideImage}
            unoptimized={!isCloudinaryUrl(single.url)}
          />
          {single.caption ? (
            <div className={styles.captionOverlay}>{single.caption}</div>
          ) : null}
        </div>
      </div>
    );
  }

  const swiperModules = [
    Navigation,
    Pagination,
    Autoplay,
    EffectFade,
    EffectCoverflow,
    EffectCards,
    A11y,
    Keyboard,
  ];

  return (
    <div
      className={`${styles.sliderWrapper} ${styles[variant]} ${className}`.trim()}
    >
      <Swiper
        modules={swiperModules}
        effect={effect}
        slidesPerView={1}
        loop={effect !== "cards" && validSlides.length > 1}
        grabCursor
        keyboard={{ enabled: true }}
        navigation
        pagination={{ clickable: true }}
        autoplay={
          autoplay
            ? {
                delay: autoplayDelayMs,
                disableOnInteraction: false,
                pauseOnMouseEnter: true,
              }
            : false
        }
        fadeEffect={effect === "fade" ? { crossFade: true } : undefined}
        coverflowEffect={
          effect === "coverflow"
            ? {
                rotate: 20,
                stretch: 0,
                depth: 120,
                modifier: 1,
                slideShadows: false,
              }
            : undefined
        }
        className={styles.swiperRoot}
      >
        {validSlides.map((slide, index) => (
          <SwiperSlide key={`${slide.url}-${index}`}>
            <div className={styles.slideFrame}>
              <Image
                src={slide.url}
                alt={
                  slide.alt ||
                  slide.caption ||
                  `Слайд ${index + 1}`
                }
                fill
                sizes={sizes}
                priority={variant === "hero" && index === 0}
                className={styles.slideImage}
                unoptimized={!isCloudinaryUrl(slide.url)}
              />
              {slide.caption ? (
                <div className={styles.captionOverlay}>{slide.caption}</div>
              ) : null}
            </div>
          </SwiperSlide>
        ))}
      </Swiper>
    </div>
  );
}
