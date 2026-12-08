"use client";

import React, { useEffect, useRef } from "react";
import gsap from "gsap";
import type { BlockAnimationPreset } from "@/types";

interface AnimatedBlockProps {
  animation?: BlockAnimationPreset;
  children: React.ReactNode;
  className?: string;
}

export default function AnimatedBlock({
  animation = "none",
  children,
  className = "",
}: AnimatedBlockProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || animation === "none") return;

    if (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const fromVars: gsap.TweenVars =
      animation === "fade-up"
        ? { opacity: 0, y: 24 }
        : animation === "slide-left"
          ? { opacity: 0, x: 32 }
          : animation === "scale-in"
            ? { opacity: 0, scale: 0.94 }
            : { opacity: 0 };

    const toVars: gsap.TweenVars = {
      opacity: 1,
      x: 0,
      y: 0,
      scale: 1,
      duration: 0.55,
      ease: "power2.out",
      clearProps: "transform,opacity",
    };

    const runAnimation = () => {
      const ctx = gsap.context(() => {
        gsap.fromTo(el, fromVars, toVars);
      }, containerRef);
      return ctx;
    };

    if (typeof IntersectionObserver === "undefined") {
      const ctx = runAnimation();
      return () => ctx.revert();
    }

    let ctx: gsap.Context | null = null;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          ctx = runAnimation();
          observer.disconnect();
        }
      },
      { threshold: 0.12 },
    );

    observer.observe(el);

    return () => {
      observer.disconnect();
      ctx?.revert();
    };
  }, [animation]);

  if (!animation || animation === "none") {
    return <>{children}</>;
  }

  return (
    <div ref={containerRef} className={className}>
      {children}
    </div>
  );
}
