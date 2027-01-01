"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import Guides from "@/components/imotpoint-guides/Guides";
import { useVideoBroyach } from "./video-broyach";

/**
 * Видео библиотеката на /polezno: голямо видео отгоре, филтър по тема и
 * мрежа от корици. Клик на корица пуска видеото веднага в плейър върху
 * страницата (без да се зарежда нова страница); оттам се стига и до
 * цялата тема със стъпките, чеклиста и източниците.
 */

export type VideoZapis = {
  slug: string;
  zaglavie: string;
  opisanie: string;
  pateka: string;
  patekaIme: string;
  snimka?: string;
  src: string;
  /** Кадърът от самото видео: показва се, докато плейърът зарежда. */
  poster?: string;
  subs?: string;
  dalzhina: string;
  hor: boolean;
};

type Filtar = { id: string; ime: string };

function Play({ golyam = false }: { golyam?: boolean }) {
  return (
    <span
      aria-hidden
      className={`flex items-center justify-center rounded-full bg-white/95 text-slate-900 shadow-[0_6px_30px_rgba(0,0,0,0.35)] transition duration-200 group-hover:scale-105 group-hover:bg-white ${
        golyam ? "h-20 w-20 sm:h-24 sm:w-24" : "h-14 w-14"
      }`}
    >
      <svg
        viewBox="0 0 24 24"
        className={golyam ? "ml-1.5 h-9 w-9 sm:h-10 sm:w-10" : "ml-1 h-6 w-6"}
        fill="currentColor"
      >
        <path d="M8 5.14v13.72a1 1 0 0 0 1.52.85l10.97-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14Z" />
      </svg>
    </span>
  );
}

function Korica({
  v,
  golyam = false,
  priority = false,
}: {
  v: VideoZapis;
  golyam?: boolean;
  priority?: boolean;
}) {
  return (
    <span className="relative block aspect-video overflow-hidden rounded-xl bg-slate-800">
      {v.snimka && (
        <Image
          src={v.snimka}
          alt=""
          fill
          priority={priority}
          unoptimized={!v.snimka.includes("images.unsplash.com")}
          sizes={golyam ? "(min-width: 1024px) 720px, 100vw" : "(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw"}
          className="object-cover transition duration-500 group-hover:scale-[1.03]"
        />
      )}
      <span className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
      <span className="absolute inset-0 flex items-center justify-center">
        <Play golyam={golyam} />
      </span>
      <span className="absolute bottom-2.5 right-2.5 rounded-md bg-black/75 px-1.5 py-0.5 text-xs font-semibold tabular-nums text-white">
        {v.dalzhina}
      </span>
    </span>
  );
}

function Pleyar({ v, zatvori }: { v: VideoZapis; zatvori: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  useVideoBroyach(ref, v.slug, "biblioteka");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && zatvori();
    document.addEventListener("keydown", onKey);
    const staro = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.play().catch(() => {});
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = staro;
    };
  }, [zatvori]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={v.zaglavie}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-0 sm:p-6"
      onClick={zatvori}
    >
      <div className="w-full max-w-5xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-4 px-4 pb-3 sm:px-0">
          <p className="text-sm text-white/60">{v.patekaIme}</p>
          <button
            type="button"
            onClick={zatvori}
            className="rounded-full px-3 py-1.5 text-sm font-medium text-white/80 ring-1 ring-white/25 transition hover:bg-white/10 hover:text-white"
          >
            Затвори ✕
          </button>
        </div>
        <video
          ref={ref}
          src={v.src}
          poster={v.poster}
          controls
          playsInline
          autoPlay
          className={
            v.hor
              ? "aspect-video w-full bg-black sm:rounded-lg"
              : "mx-auto aspect-[9/16] max-h-[75vh] bg-black sm:rounded-lg"
          }
        >
          {v.subs && <track kind="subtitles" src={v.subs} srcLang="bg" label="Български" default />}
        </video>
        <div className="flex flex-col gap-3 px-4 pt-4 sm:flex-row sm:items-end sm:justify-between sm:px-0">
          <h2 className="font-display text-2xl text-white sm:text-3xl">{v.zaglavie}</h2>
          <Link
            href={`/polezno/${v.slug}`}
            className="shrink-0 text-sm font-semibold text-accent-300 underline-offset-4 hover:underline"
          >
            Стъпки, чеклист и закон →
          </Link>
        </div>
      </div>
    </div>
  );
}

export function VideoBiblioteka({
  glavno,
  sledGlavnoto,
  videa,
  filtri,
}: {
  glavno: VideoZapis;
  sledGlavnoto: VideoZapis[];
  videa: VideoZapis[];
  filtri: Filtar[];
}) {
  const [pusnato, setPusnato] = useState<VideoZapis | null>(null);
  const [filtar, setFiltar] = useState("vsichki");
  const zatvori = useCallback(() => setPusnato(null), []);

  const vidimi = filtar === "vsichki" ? videa : videa.filter((v) => v.pateka === filtar);

  return (
    <>
      {/* Голямото видео: откъдето повечето хора трябва да започнат. */}
      <section className="bg-slate-950 text-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 lg:grid-cols-[1.6fr_1fr] lg:py-14">
          <button
            type="button"
            onClick={() => setPusnato(glavno)}
            className="group block self-start text-left"
            aria-label={`Пусни: ${glavno.zaglavie}`}
          >
            <Korica v={glavno} golyam priority />
          </button>
          <div className="flex flex-col">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent-300">
              Започни оттук
            </p>
            <h2 className="mt-3 font-display text-3xl leading-tight sm:text-4xl">
              {glavno.zaglavie}
            </h2>
            <p className="mt-3 text-white/70">{glavno.opisanie}</p>
            <button
              type="button"
              onClick={() => setPusnato(glavno)}
              className="mt-5 inline-flex w-fit items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 transition hover:bg-accent-100"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden>
                <path d="M8 5.14v13.72a1 1 0 0 0 1.52.85l10.97-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14Z" />
              </svg>
              Гледай · {glavno.dalzhina}
            </button>

            <p className="mt-8 border-t border-white/10 pt-5 text-xs font-semibold uppercase tracking-[0.18em] text-white/50">
              После
            </p>
            <ol className="mt-3 space-y-3">
              {sledGlavnoto.map((v, i) => (
                <li key={v.slug}>
                  <button
                    type="button"
                    onClick={() => setPusnato(v)}
                    className="group flex w-full items-center gap-3 text-left"
                  >
                    <span className="relative block aspect-video w-28 shrink-0 overflow-hidden rounded-md bg-slate-800">
                      {v.snimka && (
                        <Image
                          src={v.snimka}
                          alt=""
                          fill
                          sizes="112px"
                          unoptimized={!v.snimka.includes("images.unsplash.com")}
                          className="object-cover opacity-90 transition group-hover:opacity-100"
                        />
                      )}
                      <span className="absolute bottom-1 right-1 rounded bg-black/75 px-1 text-[10px] font-semibold text-white">
                        {v.dalzhina}
                      </span>
                    </span>
                    <span className="text-sm leading-snug">
                      <span className="text-white/40">{i + 2}. </span>
                      <span className="font-medium text-white/90 group-hover:text-white">
                        {v.zaglavie}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4">
        <Guides />
      </div>

      {/* Всички видеа, с филтър по тема. */}
      <section id="videa" className="mx-auto max-w-6xl scroll-mt-24 px-4 pt-12">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <h2 className="font-display text-3xl text-slate-900">Всички видеа</h2>
          <p className="text-sm text-slate-500">{videa.length} видеа за имоти</p>
        </div>
        <div className="-mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          {[{ id: "vsichki", ime: "Всички" }, ...filtri].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFiltar(f.id)}
              aria-pressed={filtar === f.id}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition ${
                filtar === f.id
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {f.ime}
            </button>
          ))}
        </div>

        <ul className="mt-6 grid gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
          {vidimi.map((v) => (
            <li key={v.slug}>
              <button
                type="button"
                onClick={() => setPusnato(v)}
                className="group block w-full text-left"
                aria-label={`Пусни: ${v.zaglavie}`}
              >
                <Korica v={v} />
              </button>
              <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-accent-700">
                {v.patekaIme}
              </p>
              <Link
                href={`/polezno/${v.slug}`}
                className="mt-1 block text-lg font-semibold leading-snug text-slate-900 hover:text-brand-700"
              >
                {v.zaglavie}
              </Link>
              <p className="mt-1 line-clamp-2 text-sm text-slate-600">{v.opisanie}</p>
            </li>
          ))}
        </ul>
      </section>

      {pusnato && <Pleyar v={pusnato} zatvori={zatvori} />}
    </>
  );
}
