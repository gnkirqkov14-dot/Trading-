"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { podgotvi, tarsiSOcenki, type Zapis } from "@/lib/tarsachka-tarsene";
import { PomoshtnikEkran } from "@/components/pomoshtnik-ekrani";
import { formatPrice } from "@/lib/listing-labels";
import type { Kartinka } from "@/lib/pomoshtnik-tarsene";
import type { PomoshtnikRezultat } from "@/lib/types/pomoshtnik";
import {
  NACHALNI,
  NE_RAZBRAH,
  POZDRAV,
  PRAG_GOTOV_S_AI,
  nameriTema,
  temaZaStranica,
  temiKatoZapisi,
  type Deystvie,
  type Tema,
} from "@/lib/pomoshtnik";

/**
 * Помощникът: балонче долу вдясно на всяка страница (и в приложението,
 * над долното меню). Отваря малък чат с готови отговори и бутони, които
 * водят до страницата или пускат обиколката (`?tur=1`).
 *
 * Готовите отговори са тук, в браузъра, и не струват нищо. Написан въпрос
 * първо се търси в тях; само ако няма ясен готов отговор и човекът е
 * влязъл, отива към евтиния AI (`/api/pomoshtnik`, с лимити). Текстът е в
 * `lib/pomoshtnik.ts`.
 */

const POKANA = "ip_pomoshtnik_pokana";

type Replika = {
  id: number;
  ot: "bot" | "az";
  tekst: string[];
  deystviya?: Deystvie[];
  /** Теми като бутони под репликата. */
  temi?: string[];
  linkove?: Zapis[];
  /** Дали репликата е от AI (за историята към сървъра). */
  ai?: boolean;
  kartinka?: Kartinka;
  /** Намерените обяви, когато човекът търси имот. */
  tarsene?: PomoshtnikRezultat["tarsene"];
};

/** „Намери ми двустаен в Кършияка“ — търсене на имот, не въпрос за сайта. */
const TARSENE =
  /(намери|намерете|търся|търсим|покажи|има ли|искам|трябва ми|дай ми).{0,40}(стаен|апартамент|къща|вила|парцел|офис|гараж|магазин|имот|жилище|стая|студио|мезонет|склад)|(едно|дву|три|четири|много)стаен/i;

type AiSastoyanie = { ai: boolean; prichina: string | null } | null;

let keshIndeks: Promise<Zapis[]> | null = null;
function vzemiIndeks(): Promise<Zapis[]> {
  keshIndeks ??= fetch("/api/tarsachka")
    .then((r) => (r.ok ? (r.json() as Promise<Zapis[]>) : []))
    .catch(() => {
      keshIndeks = null;
      return [];
    });
  return keshIndeks;
}

/** Праща едно отваряне към /api/pomoshtnik/sesiya и нулира брояча. */
function izpratiSesiya(b: { start: number; gotovi: number; svobodni: number }) {
  if (!b.start) return;
  const sekundi = Math.round((Date.now() - b.start) / 1000);
  b.start = 0;
  try {
    if (localStorage.getItem("ip_admin") === "1") return;
    if (/bot|crawl|spider|preview|lighthouse/i.test(navigator.userAgent)) return;
    let posetitel = localStorage.getItem("ip_posetitel");
    if (!posetitel) {
      posetitel = crypto.randomUUID();
      localStorage.setItem("ip_posetitel", posetitel);
    }
    const tyalo = JSON.stringify({ posetitel, sekundi, gotovi: b.gotovi, svobodni: b.svobodni });
    navigator.sendBeacon?.("/api/pomoshtnik/sesiya", new Blob([tyalo], { type: "application/json" }));
  } catch {}
}

let broyach = 0;
const novId = () => ++broyach;

function otgovorZaTema(t: Tema): Replika {
  return { id: novId(), ot: "bot", tekst: t.otgovor, deystviya: t.deystviya, temi: t.oshte, kartinka: t.kartinka };
}

export function Pomoshtnik() {
  const pathname = usePathname();
  const [otvoreno, setOtvoreno] = useState(false);
  const [repliki, setRepliki] = useState<Replika[]>([]);
  const [pole, setPole] = useState("");
  const [pishe, setPishe] = useState(false);
  const [ai, setAi] = useState<AiSastoyanie>(null);
  const [pokana, setPokana] = useState(false);
  const spisak = useRef<HTMLDivElement>(null);
  // Едно отваряне: кога е отворено и колко теми/въпроса (за /admin/pomoshtnik).
  const brVaprosi = useRef({ start: 0, gotovi: 0, svobodni: 0 });
  const vhod = useRef<HTMLInputElement>(null);

  const podgotveniTemi = useMemo(() => podgotvi(temiKatoZapisi()), []);
  const skrit = pathname.startsWith("/admin");

  // Малка покана веднъж на устройство, ако човек се позабави.
  useEffect(() => {
    if (skrit) return;
    try {
      if (localStorage.getItem(POKANA)) return;
    } catch {
      return;
    }
    const t1 = window.setTimeout(() => setPokana(true), 25_000);
    const t2 = window.setTimeout(() => setPokana(false), 37_000);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [skrit]);

  // Новата реплика да се вижда: превърташ списъка до долу, след като е
  // нарисуван (иначе височината още не е сметната).
  useEffect(() => {
    const el = spisak.current;
    if (!el) return;
    const id = requestAnimationFrame(() => el.scrollTo({ top: el.scrollHeight, behavior: "smooth" }));
    return () => cancelAnimationFrame(id);
  }, [repliki, pishe]);

  // При затваряне (или напускане на страницата с отворен прозорец)
  // записваме колко време е стояло отворено.
  useEffect(() => {
    if (!otvoreno) {
      izpratiSesiya(brVaprosi.current);
      return;
    }
    const naIzlizane = () => izpratiSesiya(brVaprosi.current);
    window.addEventListener("pagehide", naIzlizane);
    return () => window.removeEventListener("pagehide", naIzlizane);
  }, [otvoreno]);

  useEffect(() => {
    if (!otvoreno) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOtvoreno(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [otvoreno]);

  if (skrit) return null;

  function zapomniPokana() {
    setPokana(false);
    try {
      localStorage.setItem(POKANA, "1");
    } catch {}
  }

  function otvori() {
    zapomniPokana();
    brVaprosi.current = { start: Date.now(), gotovi: 0, svobodni: 0 };
    setOtvoreno(true);
    if (repliki.length === 0) {
      const tur = temaZaStranica(pathname)?.deystviya.find((d) => d.tur);
      const nachalo: Replika[] = [{ id: novId(), ot: "bot", tekst: [POZDRAV], temi: NACHALNI }];
      if (tur) {
        nachalo.push({
          id: novId(),
          ot: "bot",
          tekst: ["Да ти покажа на екрана как работи тази страница?"],
          deystviya: [{ ...tur, glaven: true }],
        });
      }
      setRepliki(nachalo);
    }
    if (ai === null) {
      fetch("/api/pomoshtnik")
        .then((r) => r.json() as Promise<{ ai: boolean; prichina: string | null }>)
        .then(setAi)
        .catch(() => setAi({ ai: false, prichina: "izklyuchen" }));
    }
    vzemiIndeks();
  }

  function izberiTema(id: string) {
    const t = nameriTema(id);
    if (!t) return;
    brVaprosi.current.gotovi++;
    setRepliki((r) => [...r, { id: novId(), ot: "az", tekst: [t.etiket] }, otgovorZaTema(t)]);
  }

  function kamNachaloto() {
    setRepliki((r) => [...r, { id: novId(), ot: "bot", tekst: ["Избери тема:"], temi: NACHALNI }]);
  }

  async function izprati(e?: React.FormEvent) {
    e?.preventDefault();
    const vapros = pole.trim().slice(0, 300);
    if (!vapros || pishe) return;
    setPole("");
    const moya: Replika = { id: novId(), ot: "az", tekst: [vapros] };
    setRepliki((r) => [...r, moya]);

    brVaprosi.current.svobodni++;
    const ocenki = tarsiSOcenki(podgotveniTemi, vapros, 3);
    // Търсене на имот с включен AI: направо към AI, той вади обявите.
    const tarsiImot = Boolean(ai?.ai) && TARSENE.test(vapros);
    const gotov = tarsiImot ? undefined : ocenki.find((o) => o.vsichki && (!ai?.ai || o.sbor >= PRAG_GOTOV_S_AI));
    if (gotov) {
      const t = nameriTema(gotov.zapis.href.slice(1));
      if (t) {
        setRepliki((r) => [...r, otgovorZaTema(t)]);
        return;
      }
    }

    const vazmozhni = ocenki.map((o) => o.zapis.href.slice(1));
    const indeks = await vzemiIndeks();
    const linkove = tarsiSOcenki(podgotvi(indeks), vapros, 3)
      .filter((o) => o.vsichki)
      .map((o) => o.zapis);

    if (ai?.ai) {
      setPishe(true);
      const istoriya = [...repliki, moya]
        .filter((r) => r.ot === "az" || r.ai)
        .slice(-6)
        .map((r) => ({ role: r.ot === "az" ? "user" : "assistant", content: r.tekst.join("\n") }));
      try {
        const res = await fetch("/api/pomoshtnik", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ istoriya }),
        });
        const data = (await res.json()) as Partial<PomoshtnikRezultat> & { otkaz?: string };
        if (data.otkaz === "vhod" || data.otkaz === "izklyuchen") {
          setAi({ ai: false, prichina: data.otkaz });
        }
        setRepliki((r) => [
          ...r,
          {
            id: novId(),
            ot: "bot",
            tekst: (data.tekst || NE_RAZBRAH).split(/\n+/).filter(Boolean),
            ai: res.ok,
            deystviya: res.ok && data.butoni?.length ? data.butoni : undefined,
            kartinka: res.ok ? (data.kartinka ?? undefined) : undefined,
            tarsene: res.ok ? (data.tarsene ?? undefined) : undefined,
            // Сам предлага следващи стъпки: близките готови теми.
            temi: data.tarsene
              ? ["predlozhi-cena", "tarsya-imot"]
              : vazmozhni.length
                ? vazmozhni
                : res.ok
                  ? undefined
                  : NACHALNI.slice(0, 4),
            linkove: linkove.length && !data.tarsene ? linkove : undefined,
          },
        ]);
      } catch {
        setRepliki((r) => [...r, { id: novId(), ot: "bot", tekst: [NE_RAZBRAH], temi: NACHALNI.slice(0, 4) }]);
      } finally {
        setPishe(false);
      }
      return;
    }

    // Без AI: предлагаме близките теми и страниците от търсачката.
    if (vazmozhni.length || linkove.length) {
      setRepliki((r) => [
        ...r,
        {
          id: novId(),
          ot: "bot",
          tekst: ["Може би търсиш това:"],
          temi: vazmozhni.length ? vazmozhni : undefined,
          linkove: linkove.length ? linkove : undefined,
        },
      ]);
    } else {
      const tekst = [NE_RAZBRAH];
      if (ai?.prichina === "vhod") {
        tekst.push("Ако влезеш в профила си, мога да отговарям и на свободни въпроси.");
      }
      setRepliki((r) => [
        ...r,
        {
          id: novId(),
          ot: "bot",
          tekst,
          temi: ["kontakt", ...NACHALNI.slice(0, 3)],
          deystviya: ai?.prichina === "vhod" ? [{ tekst: "Вход", href: "/login" }] : undefined,
        },
      ]);
    }
  }

  return (
    <>
      {/* Бутонът */}
      {!otvoreno && (
        <div className="ip-pomoshtnik fixed bottom-4 right-4 z-[70] flex flex-col items-end gap-2">
          {pokana && (
            <button
              type="button"
              onClick={otvori}
              className="pomoshtnik-poyava max-w-[15rem] rounded-2xl rounded-br-md bg-white px-4 py-3 text-left text-sm font-medium text-slate-800 shadow-[0_12px_32px_-10px_rgba(15,43,71,0.45)] ring-1 ring-slate-200"
            >
              Здравей! Ако нещо не е ясно, питай ме тук.
            </button>
          )}
          <button
            type="button"
            onClick={otvori}
            aria-label="Питай тук: отвори"
            className="pomoshtnik-puls group relative flex h-14 items-center gap-2 rounded-full bg-[#15966F] pl-1.5 pr-5 text-white shadow-[0_14px_30px_-8px_rgba(12,90,66,0.7)] ring-2 ring-white transition hover:bg-[#118260] active:scale-95 sm:h-16 sm:pl-2 sm:pr-6"
          >
            <span className="relative">
              <Konsultant className="h-11 w-11 sm:h-12 sm:w-12" />
              <span className="absolute bottom-0.5 right-0.5 h-3 w-3 rounded-full bg-[#7CF0C5] ring-2 ring-[#15966F]" />
            </span>
            <span className="text-[1rem] font-extrabold sm:text-[1.05rem]">Питай тук</span>
          </button>
        </div>
      )}

      {/* Прозорецът */}
      {otvoreno && (
        <>
          <button
            type="button"
            aria-label="Затвори помощника"
            onClick={() => setOtvoreno(false)}
            className="fixed inset-0 z-[1100] cursor-default bg-slate-900/30 backdrop-blur-[2px] sm:hidden"
          />
          <section
            role="dialog"
            aria-label="Консултант"
            className="pomoshtnik-poyava ip-pomoshtnik-panel fixed inset-x-2 bottom-2 z-[1110] flex h-[82dvh] flex-col overflow-hidden rounded-[26px] bg-[#F4F7FB] shadow-[0_24px_60px_-16px_rgba(15,43,71,0.55)] ring-1 ring-slate-200 sm:inset-x-auto sm:bottom-5 sm:right-5 sm:h-[600px] sm:max-h-[calc(100dvh-2.5rem)] sm:w-[390px]"
          >
            <header className="flex items-center gap-3 bg-[#1B5080] px-4 py-3 text-white">
              <Konsultant className="h-11 w-11 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="font-bold leading-tight">Консултант</p>
                <p className="text-xs text-white/75">
                  {ai?.ai ? "Готови отговори и свободни въпроси" : "Готови отговори за сайта"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOtvoreno(false)}
                aria-label="Затвори"
                className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/15"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden>
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </header>

            <div ref={spisak} className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-3 py-4" aria-live="polite">
              {repliki.map((r) => (
                <Balon key={r.id} r={r} izberiTema={izberiTema} zatvori={() => setOtvoreno(false)} />
              ))}
              {pishe && (
                <div className="flex gap-1 px-2 py-1" aria-label="Пише...">
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="h-2 w-2 animate-bounce rounded-full bg-slate-400" style={{ animationDelay: `${i * 120}ms` }} />
                  ))}
                </div>
              )}
            </div>

            <div className="border-t border-slate-200 bg-white px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
              {repliki.length > 2 && (
                <button type="button" onClick={kamNachaloto} className="mb-2 text-xs font-semibold text-[#1B5080] underline-offset-2 hover:underline">
                  Всички теми
                </button>
              )}
              <form onSubmit={izprati} className="flex items-center gap-2">
                <input
                  ref={vhod}
                  value={pole}
                  onChange={(e) => setPole(e.target.value)}
                  maxLength={300}
                  placeholder={ai?.ai ? "Попитай за сайта или за имоти..." : "Напиши с какво да помогна..."}
                  className="h-11 min-w-0 flex-1 rounded-full border border-slate-200 bg-[#F4F7FB] px-4 text-[16px] outline-none focus:border-[#1B5080] focus:bg-white"
                />
                <button
                  type="submit"
                  disabled={!pole.trim() || pishe}
                  aria-label="Изпрати"
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#2DBA88] text-white transition active:scale-95 disabled:opacity-40"
                >
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </button>
              </form>
            </div>
          </section>
        </>
      )}
    </>
  );
}

function Balon({ r, izberiTema, zatvori }: { r: Replika; izberiTema: (id: string) => void; zatvori: () => void }) {
  if (r.ot === "az") {
    return (
      <div className="flex justify-end">
        <p className="max-w-[80%] rounded-2xl rounded-br-md bg-[#1B5080] px-3.5 py-2 text-[0.95rem] text-white">{r.tekst.join(" ")}</p>
      </div>
    );
  }
  const temi = (r.temi ?? []).map(nameriTema).filter((t): t is Tema => Boolean(t));
  return (
    <div className="space-y-2">
      <div className="max-w-[88%] space-y-1.5 rounded-2xl rounded-bl-md bg-white px-3.5 py-2.5 text-[0.95rem] leading-relaxed text-slate-800 shadow-sm ring-1 ring-slate-100">
        {r.tekst.map((t, i) => (
          <p key={i}>{r.ai ? sLinkove(t, zatvori) : t}</p>
        ))}
      </div>
      {r.tarsene && <NamereniObyavi t={r.tarsene} zatvori={zatvori} />}
      {r.kartinka && (
        <div className="pl-1">
          <PomoshtnikEkran id={r.kartinka} />
        </div>
      )}
      {r.deystviya && r.deystviya.length > 0 && (
        <div className="flex flex-wrap gap-2 pl-1">
          {r.deystviya.map((d) => (
            <DeystvieButon key={d.href + d.tekst} d={d} zatvori={zatvori} />
          ))}
        </div>
      )}
      {r.linkove && r.linkove.length > 0 && (
        <ul className="space-y-1 pl-1">
          {r.linkove.map((z) => (
            <li key={z.href + z.zaglavie}>
              <Link href={z.href} onClick={zatvori} className="block rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-slate-200 hover:ring-[#1B5080]">
                <span className="font-semibold text-[#1B5080]">{z.zaglavie}</span>
                <span className="block text-xs text-slate-500">{z.opisanie}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {temi.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pl-1">
          {temi.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => izberiTema(t.id)}
              className="rounded-full border border-[#1B5080]/25 bg-white px-3 py-1.5 text-[0.85rem] font-semibold text-[#1B5080] transition hover:bg-[#1B5080] hover:text-white active:scale-95"
            >
              {t.etiket}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function NamereniObyavi({ t, zatvori }: { t: NonNullable<PomoshtnikRezultat["tarsene"]>; zatvori: () => void }) {
  if (t.obyavi.length === 0) {
    return (
      <div className="space-y-2 pl-1">
        <p className="rounded-xl bg-white px-3 py-2 text-sm text-slate-600 ring-1 ring-slate-200">
          В момента няма такива обяви{t.myasto ? ` в ${t.myasto}` : ""}. Пусни „Търся имот“ и собствениците ще те намерят.
        </p>
        <DeystvieButon d={{ tekst: "Търся имот", href: "/tarsya-imot", glaven: true }} zatvori={zatvori} />
      </div>
    );
  }
  return (
    <div className="space-y-2 pl-1">
      {t.bezKvartal && (
        <p className="text-xs text-slate-500">
          В „{t.bezKvartal}“ няма такива в момента. Ето в {t.myasto ?? "целия град"}:
        </p>
      )}
      <ul className="space-y-1.5">
        {t.obyavi.map((o) => (
          <li key={o.id}>
            <Link
              href={`/listings/${o.id}`}
              onClick={zatvori}
              className="flex gap-2.5 rounded-xl bg-white p-1.5 pr-3 ring-1 ring-slate-200 transition hover:ring-[#1B5080] active:scale-[0.99]"
            >
              {o.snimka ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={o.snimka} alt="" loading="lazy" className="h-16 w-20 shrink-0 rounded-lg bg-slate-100 object-cover" />
              ) : (
                <span className="grid h-16 w-20 shrink-0 place-items-center rounded-lg bg-slate-100 text-[10px] text-slate-400">без снимка</span>
              )}
              <span className="min-w-0 flex-1 py-0.5">
                <span className="block text-[0.95rem] font-extrabold text-slate-900">
                  {formatPrice(o.cena)}
                  {o.naem && o.cena ? " / мес." : ""}
                </span>
                <span className="block truncate text-[0.8rem] font-semibold text-slate-700">{o.zaglavie}</span>
                <span className="block truncate text-[0.75rem] text-slate-500">
                  {[o.myasto, o.kvm ? `${o.kvm} кв.м` : null].filter(Boolean).join(" · ")}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <DeystvieButon
        d={{ tekst: t.broy > t.obyavi.length ? `Виж всички ${t.broy}` : "Отвори в обявите", href: t.adres, glaven: true }}
        zatvori={zatvori}
      />
    </div>
  );
}

function DeystvieButon({ d, zatvori }: { d: Deystvie; zatvori: () => void }) {
  const klas = d.glaven
    ? "bg-[#2DBA88] text-white shadow-[0_8px_18px_-8px_rgba(45,186,136,0.9)]"
    : "bg-white text-[#1B5080] ring-1 ring-[#1B5080]/30";
  const vatre = (
    <>
      {d.tur && <span aria-hidden>▶ </span>}
      {d.tekst}
    </>
  );
  const obshto = `inline-flex min-h-10 items-center rounded-full px-4 text-sm font-bold transition active:scale-95 ${klas}`;
  if (d.tur) {
    // Обиколката чете ?tur=1 при зареждане на страницата — затова пълно
    // зареждане, не навигация в браузъра.
    return (
      <a href={d.href} onClick={(e) => { e.preventDefault(); zatvori(); window.location.assign(d.href); }} className={obshto}>
        {vatre}
      </a>
    );
  }
  if (!d.href.startsWith("/")) {
    return (
      <a href={d.href} className={obshto}>
        {vatre}
      </a>
    );
  }
  return (
    <Link href={d.href} onClick={zatvori} className={obshto}>
      {vatre}
    </Link>
  );
}

/** Адресите от сайта (/listings) и имейлът в AI отговора стават линкове. */
function sLinkove(tekst: string, zatvori: () => void): ReactNode[] {
  const re = /(^|[\s(„"])(\/[a-z][a-z0-9\-/?=&_.]*[a-z0-9/]|[\w.+-]+@[\w-]+\.[a-z]{2,})/g;
  const out: ReactNode[] = [];
  let posleden = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(tekst))) {
    const start = m.index + m[1].length;
    out.push(tekst.slice(posleden, start));
    const a = m[2];
    out.push(
      a.startsWith("/") ? (
        <Link key={start} href={a} onClick={zatvori} className="font-semibold text-[#1B5080] underline underline-offset-2">
          {a}
        </Link>
      ) : (
        <a key={start} href={`mailto:${a}`} className="font-semibold text-[#1B5080] underline underline-offset-2">
          {a}
        </a>
      ),
    );
    posleden = start + a.length;
  }
  out.push(tekst.slice(posleden));
  return out;
}

/** Човечето-консултант: усмихнато лице със слушалки, в бял кръг. */
function Konsultant({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <circle cx="24" cy="24" r="24" fill="#fff" />
      <clipPath id="pomoshtnik-krag">
        <circle cx="24" cy="24" r="24" />
      </clipPath>
      <g clipPath="url(#pomoshtnik-krag)">
        <path d="M8 50c1.5-9 8-13.5 16-13.5S38.5 41 40 50Z" fill="#1B5080" />
        <path d="M20.5 36.8 24 41l3.5-4.2Z" fill="#fff" />
        <rect x="20.5" y="29" width="7" height="8" rx="3" fill="#F2BE94" />
        <circle cx="24" cy="21" r="10" fill="#F6CBA3" />
        <path d="M14 20.5c0-7 4.6-10.5 10-10.5s10 3.5 10 10c-2.6-.2-6.5-1.6-8.6-4.3C23.6 18.4 18.6 20.4 14 20.5Z" fill="#3A2A20" />
        <circle cx="20.2" cy="22.3" r="1.3" fill="#1F2A37" />
        <circle cx="27.8" cy="22.3" r="1.3" fill="#1F2A37" />
        <path d="M20.6 26.2c1.9 1.8 4.9 1.8 6.8 0" fill="none" stroke="#1F2A37" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M12.6 22a11.4 11.4 0 0 1 22.8 0" fill="none" stroke="#1F2A37" strokeWidth="1.8" />
        <rect x="11" y="20" width="4" height="7" rx="2" fill="#1F2A37" />
        <rect x="33" y="20" width="4" height="7" rx="2" fill="#1F2A37" />
        <path d="M35 26.5c0 3.5-2.5 5.5-6.5 5.5" fill="none" stroke="#1F2A37" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="28" cy="32" r="1.6" fill="#2DBA88" />
      </g>
    </svg>
  );
}

