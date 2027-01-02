import Link from "next/link";
import { CEL_IME, type PublichniOtzivi } from "@/lib/otzivi";
import { OstaviOtzivButon, Zvezda } from "@/components/otzivi/otziv-forma";

/** Отзив само със звезди (без изречение): пишем оценката с дума. */
const ZVEZDI_OCENKA: Record<number, string> = { 5: "Отлично", 4: "Добре" };

function Zvezdi({ n }: { n: number }) {
  return (
    <span className="flex gap-0.5" aria-label={`${n} от 5 звезди`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Zvezda key={i} plna={i <= Math.round(n)} />
      ))}
    </span>
  );
}

function mesec(data: string) {
  return new Date(data).toLocaleDateString("bg-BG", {
    month: "long",
    year: "numeric",
    timeZone: "Europe/Sofia",
  });
}

/**
 * „Отзиви от потребители“: средна оценка + карти с доволните отзиви.
 * Не се показва, докато няма нито един публичен отзив (без измислени).
 */
export function OtziviSekciya({
  danni,
  primerni = false,
  vsichkiLink = true,
}: {
  danni: PublichniOtzivi;
  primerni?: boolean;
  vsichkiLink?: boolean;
}) {
  if (danni.otzivi.length === 0) return null;

  return (
    <section className="bg-white py-10 sm:py-16">
      <div className="mx-auto max-w-6xl px-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[0.68rem] font-extrabold uppercase tracking-[0.17em] text-brand-600">
              {primerni ? "Примерни отзиви (само за преглед)" : "Какво казват хората"}
            </p>
            <h2 className="mt-2 font-display text-[1.45rem] font-semibold leading-tight text-slate-900 sm:text-3xl">
              Отзиви от потребители
            </h2>
            {danni.sredno != null && danni.broy > 0 && (
              <div className="mt-2 flex items-center gap-2 text-sm text-slate-600">
                <Zvezdi n={danni.sredno} />
                <span>
                  <b className="text-slate-900">{danni.sredno.toLocaleString("bg-BG")}</b> от 5 ·{" "}
                  {danni.broy} {danni.broy === 1 ? "оценка" : "оценки"}
                </span>
              </div>
            )}
          </div>
          <div className="flex items-center gap-4">
            {vsichkiLink && (
              <Link
                href="/otzivi"
                className="text-sm font-semibold text-slate-600 underline underline-offset-4 hover:text-slate-900"
              >
                Всички отзиви →
              </Link>
            )}
            <OstaviOtzivButon className="rounded-full bg-[#FFC83D] font-extrabold text-[#0F2B47] shadow-[0_6px_18px_-6px_rgba(230,160,0,0.7)] transition hover:bg-[#FFB800] active:scale-[0.97] px-5 py-2.5 text-sm" />
          </div>
        </div>

        <ul className="mt-6 grid grid-cols-1 gap-4 sm:mt-8 sm:grid-cols-2 lg:grid-cols-3">
          {danni.otzivi.map((o, i) => (
            <li
              key={`${o.data}-${i}`}
              className="flex flex-col rounded-[22px] border border-slate-200 bg-[#FBFCFD] p-5"
            >
              <Zvezdi n={o.zvezdi} />
              {o.tekst ? (
                <p className="mt-3 flex-1 text-[0.97rem] leading-relaxed text-slate-800">
                  „{o.tekst}“
                </p>
              ) : (
                <p className="mt-3 flex-1 text-[0.97rem] font-semibold text-slate-800">
                  {ZVEZDI_OCENKA[o.zvezdi] ?? ""}
                </p>
              )}
              <p className="mt-4 text-sm text-slate-500">
                <b className="font-semibold text-slate-900">{o.ime}</b>
                {o.cel && <> · {CEL_IME[o.cel]}</>} · {mesec(o.data)}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
