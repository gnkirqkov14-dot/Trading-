"use client";

import { useRef } from "react";
import { useVideoBroyach } from "./video-broyach";

/** Видеото на страницата на тема в „Полезно“, с броене на гледането. */
export function TemaVideo({
  slug,
  src,
  poster,
  subs,
  hor,
}: {
  slug: string;
  src: string;
  poster?: string;
  subs?: string;
  hor?: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  useVideoBroyach(ref, slug, "tema");

  return (
    <video
      ref={ref}
      src={src}
      poster={poster}
      controls
      playsInline
      preload="metadata"
      className={
        hor
          ? "aspect-video w-full bg-black sm:rounded-lg"
          : "mx-auto aspect-[9/16] max-h-[75vh] w-full max-w-sm bg-black sm:rounded-lg"
      }
    >
      {subs && <track kind="subtitles" src={subs} srcLang="bg" label="Български" default />}
    </video>
  );
}
