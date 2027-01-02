"use client";

import { useEffect, useState, useTransition } from "react";
import { ostaviOtziv } from "@/lib/actions/otzivi";
import { createClient } from "@/lib/supabase/client";
import {
  CELI,
  MAKS_TEKST,
  POLEZNA,
  type OtzivCel,
  type OtzivIztochnik,
  type OtzivPolezna,
} from "@/lib/otzivi";

const ZVEZDI_DUMI = ["", "Зле", "Слабо", "Горе-долу", "Добре", "Отлично"];

function vApp() {
  return typeof document !== "undefined" && document.documentElement.dataset.app === "1";
}

/**
 * Прозорец за отзив: звездички 1–5 + едно изречение „какво да подобрим“.
 * При сваляне на обява (`svalyane`) първо пита „Беше ли ти полезна
 * платформата за целта ти?“ — с целта (продажба/наем/наддаване/търсене).
 * Не питаме дали е продал през нас.
 */
/** localStorage: този браузър вече е изпратил отзив (поканата не излиза). */
export const OTZIV_OSTAVEN = "ip_otziv_ostaven";
/** Събитие в прозореца: току-що е изпратен отзив (бутоните минават на „Благодарим“). */
const SABITIE_OSTAVEN = "ip-otziv-ostaven";

let proverkaVBazata: Promise<boolean> | null = null;

/** Веднъж на зареждане: влезлият има ли отзив в базата (от друго устройство). */
function imaVBazata(): Promise<boolean> {
  proverkaVBazata ??= (async () => {
    try {
      const supabase = createClient();
      const { data } = await supabase.auth.getSession();
      if (!data.session) return false;
      const { data: ima, error } = await supabase.rpc("imam_otziv");
      return !error && ima === true;
    } catch {
      return false;
    }
  })();
  return proverkaVBazata;
}

/**
 * Дали този човек вече е оставил отзив: браузърът помни (localStorage), а за
 * влезлите питаме и базата. Тогава лентата и бутоните казват „Благодарим“
 * вместо пак да канят. Преглед: `?otziv-blagodarim=1`.
 */
export function useImamOtziv() {
  const [ima, setIma] = useState(false);
  useEffect(() => {
    let zhiv = true;
    const vkluchi = () => zhiv && setIma(true);
    try {
      if (
        localStorage.getItem(OTZIV_OSTAVEN) === "1" ||
        new URLSearchParams(window.location.search).get("otziv-blagodarim") === "1"
      ) {
        vkluchi();
      } else {
        imaVBazata().then((da) => {
          if (!da) return;
          try {
            localStorage.setItem(OTZIV_OSTAVEN, "1");
          } catch {}
          vkluchi();
        });
      }
    } catch {}
    window.addEventListener(SABITIE_OSTAVEN, vkluchi);
    return () => {
      zhiv = false;
      window.removeEventListener(SABITIE_OSTAVEN, vkluchi);
    };
  }, []);
  return ima;
}

export function OtzivProzorec({
  otvoren,
  zatvori,
  svalyane,
  nachalniZvezdi = 0,
}: {
  otvoren: boolean;
  zatvori: () => void;
  svalyane?: { listingId: string; cel: OtzivCel; zaglavie?: string };
  nachalniZvezdi?: number;
}) {
  const [zvezdi, setZvezdi] = useState(nachalniZvezdi);
  const [nad, setNad] = useState(0);
  const [tekst, setTekst] = useState("");
  const [cel, setCel] = useState<OtzivCel | null>(svalyane?.cel ?? null);
  const [polezna, setPolezna] = useState<OtzivPolezna | null>(null);
  const [greshka, setGreshka] = useState<string | null>(null);
  const [gotovo, setGotovo] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!otvoren) return;
    const naEsc = (e: KeyboardEvent) => e.key === "Escape" && zatvori();
    window.addEventListener("keydown", naEsc);
    return () => window.removeEventListener("keydown", naEsc);
  }, [otvoren, zatvori]);

  if (!otvoren) return null;

  function prati() {
    if (zvezdi < 1) {
      setGreshka("Избери колко звезди даваш.");
      return;
    }
    setGreshka(null);
    const iztochnik: OtzivIztochnik = svalyane ? "svalyane" : vApp() ? "prilozhenie" : "sait";
    startTransition(async () => {
      try {
        await ostaviOtziv({
          zvezdi,
          tekst,
          iztochnik,
          cel: svalyane ? cel : null,
          polezna: svalyane ? polezna : null,
          listingId: svalyane?.listingId ?? null,
        });
        setGotovo(true);
        try {
          localStorage.setItem(OTZIV_OSTAVEN, "1");
        } catch {}
        window.dispatchEvent(new Event(SABITIE_OSTAVEN));
      } catch (err) {
        setGreshka(err instanceof Error ? err.message : "Грешка. Опитай пак.");
      }
    });
  }

  const pokazani = nad || zvezdi;

  return (
    <div
      className="fixed inset-0 z-[1200] flex items-end justify-center bg-slate-900/50 p-3 backdrop-blur-sm sm:items-center"
      onClick={zatvori}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="otziv-zaglavie"
        className="w-full max-w-md rounded-[26px] bg-white p-5 shadow-[0_24px_60px_-12px_rgba(15,43,71,0.5)] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {gotovo ? (
          <div className="py-4 text-center">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[#E6F7F0] text-3xl text-[#2DBA88]">
              ✓
            </div>
            <p className="mt-4 font-display text-xl font-semibold text-[#0F2B47]">
              Благодарим ти!
            </p>
            <p className="mt-1 text-sm text-[#6B7A8C]">
              Четем всеки отзив и с него правим сайта по-добър.
            </p>
            <button
              type="button"
              onClick={zatvori}
              className="mt-5 w-full rounded-full bg-[#FFC83D] py-3.5 text-base font-extrabold text-[#0F2B47]"
            >
              Затвори
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="otziv-zaglavie"
                  className="font-display text-xl font-semibold leading-snug text-[#0F2B47]"
                >
                  {svalyane ? "Беше ли ти полезна платформата?" : "Как ти се струва imotpoint?"}
                </h2>
                {svalyane?.zaglavie && (
                  <p className="mt-1 line-clamp-1 text-sm text-[#6B7A8C]">
                    Обявата „{svalyane.zaglavie}“ е свалена.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={zatvori}
                aria-label="Затвори"
                className="-mr-2 -mt-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-2xl text-slate-400 hover:bg-slate-100"
              >
                ×
              </button>
            </div>

            {svalyane && (
              <div className="mt-4 space-y-3">
                <div>
                  <p className="text-sm font-semibold text-[#0F2B47]">За каква цел я ползва?</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {CELI.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setCel(c.id)}
                        className={`rounded-full px-3.5 py-2 text-sm font-semibold transition ${
                          cel === c.id
                            ? "bg-[#0F2B47] text-white"
                            : "bg-[#EEF3F8] text-[#0F2B47] hover:bg-[#E1E9F2]"
                        }`}
                      >
                        {c.ime}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#0F2B47]">
                    Беше ли ти полезна за тази цел?
                  </p>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {POLEZNA.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPolezna(p.id)}
                        className={`rounded-full py-2.5 text-sm font-bold transition ${
                          polezna === p.id
                            ? "bg-[#2DBA88] text-white"
                            : "bg-[#EEF3F8] text-[#0F2B47] hover:bg-[#E1E9F2]"
                        }`}
                      >
                        {p.ime}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="mt-5">
              <p className="text-sm font-semibold text-[#0F2B47]">Твоята оценка</p>
              <div className="mt-1 flex items-center gap-1" onMouseLeave={() => setNad(0)}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-label={`${n} от 5 звезди`}
                    onClick={() => setZvezdi(n)}
                    onMouseEnter={() => setNad(n)}
                    className="grid h-12 w-12 place-items-center transition active:scale-90"
                  >
                    <Zvezda plna={n <= pokazani} razmer="h-10 w-10" />
                  </button>
                ))}
                <span className="ml-2 text-sm font-medium text-[#6B7A8C]">
                  {ZVEZDI_DUMI[pokazani]}
                </span>
              </div>
            </div>

            <label className="mt-4 block">
              <span className="text-sm font-semibold text-[#0F2B47]">
                Какво да подобрим? <span className="font-normal text-[#6B7A8C]">(по желание)</span>
              </span>
              <textarea
                value={tekst}
                onChange={(e) => setTekst(e.target.value.slice(0, MAKS_TEKST))}
                rows={2}
                placeholder="Едно изречение стига"
                className="mt-1.5 w-full resize-none rounded-2xl border border-slate-200 bg-[#F7F9FB] px-4 py-3 text-base text-[#0F2B47] outline-none focus:border-[#FFC83D] focus:bg-white"
              />
            </label>

            {greshka && <p className="mt-2 text-sm text-red-600">{greshka}</p>}

            <button
              type="button"
              onClick={prati}
              disabled={pending}
              className="mt-4 w-full rounded-full bg-[#FFC83D] py-3.5 text-base font-extrabold text-[#0F2B47] transition hover:bg-[#FFB800] active:scale-[0.98] disabled:opacity-60"
            >
              {pending ? "Изпращане…" : "Изпрати отзива"}
            </button>
            {svalyane && (
              <button
                type="button"
                onClick={zatvori}
                className="mt-2 w-full py-2 text-sm font-medium text-[#6B7A8C]"
              >
                Не сега
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export function Zvezda({
  plna,
  razmer = "h-4 w-4",
  prazna = "#E2E8F0",
  praznaLiniya = "#CBD5E1",
  pylna = "#F5B400",
  pylnaLiniya = "#E3A600",
}: {
  plna: boolean;
  razmer?: string;
  prazna?: string;
  praznaLiniya?: string;
  pylna?: string;
  pylnaLiniya?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" className={razmer} aria-hidden>
      <path
        d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z"
        fill={plna ? pylna : prazna}
        stroke={plna ? pylnaLiniya : praznaLiniya}
        strokeWidth="1"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Бутон „Остави отзив“ (най-долу на сайта, в профила, на /otzivi).
 *  След отзив показва „Благодарим за отзива“ и не кани повече. */
export function OstaviOtzivButon({
  className,
  children = "Остави отзив",
}: {
  className?: string;
  children?: React.ReactNode;
}) {
  const [otvoren, setOtvoren] = useState(false);
  const ima = useImamOtziv();
  return (
    <>
      {ima ? (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-5 py-2.5 text-sm font-bold text-[#0F2B47] ring-1 ring-[#0F2B47]/15">
          <span aria-hidden>✓</span> Благодарим за отзива
        </span>
      ) : (
        <button type="button" onClick={() => setOtvoren(true)} className={className}>
          {children}
        </button>
      )}
      {otvoren && <OtzivProzorec otvoren zatvori={() => setOtvoren(false)} />}
    </>
  );
}

/** Текстът в жълтата лента най-долу: покана или благодарност. */
export function OtzivLentaTekst() {
  const ima = useImamOtziv();
  return (
    <div>
      <p className="text-2xl tracking-[0.15em] text-[#0F2B47]" aria-hidden>
        ★★★★★
      </p>
      <p className="mt-1 font-display text-xl font-semibold text-[#0F2B47]">
        {ima ? "Благодарим за отзива!" : "Как ти се струва imotpoint?"}
      </p>
      <p className="text-sm text-[#0F2B47]/80">
        {ima
          ? "Мнението ти ни помага да правим imotpoint по-добър."
          : "Дай звезди и ни кажи с едно изречение какво да подобрим."}
      </p>
    </div>
  );
}
