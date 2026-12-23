"use client";

import React from "react";

export interface SkeletonProps {
  variant?: "text" | "rectangular";
  width?: number | string;
  height?: number | string;
  animation?: "wave";
  className?: string;
}

export function Skeleton({ variant = "text", width, height, className }: SkeletonProps) {
  return (
    <span
      aria-hidden="true"
      className={[
        "block max-w-full animate-pulse bg-hover motion-reduce:animate-none",
        variant === "text" && "origin-[0_55%] scale-y-[0.6] rounded-md",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      style={{ width, height: height ?? (variant === "text" ? "1.5em" : undefined) }}
    />
  );
}
