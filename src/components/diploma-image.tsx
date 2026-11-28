"use client";

import { useState } from "react";

const diplomaArtwork: Readonly<Record<string, string>> = {
  "frontend development": "frontend-development.jpg",
  "flutter development": "flutter-development.png",
  "ai & ml development": "ai-ml-development.png",
  "back-end web development": "back-end-web-development.jpg",
  "data analysis": "data-analysis.png",
  "software testing": "software-testing.png",
  "cyber security": "cyber-security.jpg",
};

/** Uses the uploaded photo when available, with bundled artwork for missing or broken images. */
export function DiplomaImage({ title, image, className }: { title: string; image?: string | null; className: string }) {
  const [failedImage, setFailedImage] = useState<string>();
  const key = title.trim().toLowerCase();
  const artwork = Object.hasOwn(diplomaArtwork, key) ? diplomaArtwork[key] : diplomaArtwork["frontend development"];
  const uploaded = image?.trim();
  const source = uploaded && uploaded !== failedImage ? uploaded : "/design/diplomas/" + artwork;

  // eslint-disable-next-line @next/next/no-img-element
  return <img className={className} src={source} alt="" onError={() => {
    if (source === uploaded) setFailedImage(uploaded);
  }} />;
}
