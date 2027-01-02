"use client";

import { useState, useTransition } from "react";
import { zapishiSabitie } from "@/lib/sabitie";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  otgovoriNaPredlozhenie,
  predlozhiCena,
} from "@/lib/actions/predlozheniya";

export type MoetoPredlozhenie = {
  id: string;
  cena: number;
  status: "novo" | "prieto" | "otkazano" | "ottegleno";
} | null;

const evro = (n: number) => `${n.toLocaleString("bg-BG")} €`;

/**
 * Бутон „Предложи цена“ на страницата на обявата. Гост -> вход; влязъл
 * без телефон -> профил; иначе малка форма: цена + бележка.
 */
export function PredlozhiCena({
  listingId,
  iskanaCena,
  naem,
  vlyazal,
  imaTelefon,
  moe,
}: {
  listingId: string;
  iskanaCena: number | null;
  naem: boolean;
  vlyazal: boolean;
  imaTelefon: boolean;
  moe: MoetoPredlozhenie;
}) {
  const router = useRouter();
  const [otvoreno, setOtvoreno] = useState(false);
  const [cena, setCena] = useState("");
  const [zabelezhka, setZabelezhka] = useState("");
  const [greshka, setGreshka] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const nazad = `/listings/${listingId}`;
  const butonKlas =
    "inline-flex items-center justify-center rounded-lg border-2 border-slate-900 px-5 py-2.5 font-medium text-slate-900 hover:bg-slate-900 hover:text-white disabled:opacity-50";

  if (!vlyazal) {
    return (
      <Link
        href={`/login?redirectTo=${encodeURIComponent(nazad)}`}
        className={butonKlas}
      >
        Предложи цена
      </Link>
    );
  }
  if (!imaTelefon) {
    return (
      <Link
        href={`/dashboard/profile?telefon=1&next=${encodeURIComponent(nazad)}`}
        className={butonKlas}
      >
        Предложи цена
      </Link>
    );
  }

  const chislo = Number(cena.replace(/[\s.\u00a0€]/g, "").replace(",", "."));
  const procent =
    iskanaCena && iskanaCena > 0 && Number.isFinite(chislo) && chislo > 0
      ? Math.round((1 - chislo / iskanaCena) * 100)
      : null;

  function izprati(e: React.FormEvent) {
    e.preventDefault();
    setGreshka(null);
    startTransition(async () => {
      try {
        await predlozhiCena({ listingId, cena, zabelezhka });
        zapishiSabitie("predlozhi-cena", "izprati", listingId);
        setOtvoreno(false);
        setCena("");
        setZabelezhka("");
        router.refresh();
      } catch (err) {
        setGreshka(err instanceof Error ? err.message : "Грешка.");
      }
    });
  }

  function otteglI() {
    if (!moe) return;
    setGreshka(null);
    startTransition(async () => {
      try {
        await otgovoriNaPredlozhenie(moe.id, "ottegleno");
        router.refresh();
      } catch (err) {
        setGreshka(err instanceof Error ? err.message : "Грешка.");
      }
    });
  }

  return (
    <div className="w-full">
      {moe && !otvoreno && (
        <div
          className={`mb-3 rounded-xl p-4 text-left text-sm ${
            moe.status === "prieto"
              ? "bg-emerald-50 text-emerald-900"
              : moe.status === "otkazano"
                ? "bg-amber-50 text-amber-900"
                : "bg-slate-50 text-slate-700"
          }`}
        >
          {moe.status === "novo" && (
            <>
              Предложи <strong>{evro(moe.cena)}</strong>. Чакаме отговор от
              собственика, ще ти пишем на имейла.{" "}
              <button
                type="button"
                onClick={otteglI}
                disabled={pending}
                className="underline"
              >
                Оттегли
              </button>
            </>
          )}
          {moe.status === "prieto" && (
            <>
              Собственикът <strong>прие</strong> твоето предложение от{" "}
              {evro(moe.cena)}. Свържи се с него, за да се уговорите.
            </>
          )}
          {moe.status === "otkazano" && (
            <>
              Собственикът не прие {evro(moe.cena)}. Можеш да предложиш друга
              цена.
            </>
          )}
        </div>
      )}

      {!otvoreno ? (
        <button
          type="button"
          onClick={() => {
            setOtvoreno(true);
            zapishiSabitie("predlozhi-cena", "otvori", listingId);
          }}
          className={butonKlas}
        >
          {moe?.status === "novo" ? "Промени предложението" : "Предложи цена"}
        </button>
      ) : (
        <form
          onSubmit={izprati}
          className="rounded-xl border border-slate-200 p-4 text-left"
        >
          <label className="block text-sm font-medium text-slate-900">
            Твоята цена{naem ? " на месец" : ""} (€)
            <input
              type="text"
              inputMode="numeric"
              required
              autoFocus
              value={cena}
              onChange={(e) => setCena(e.target.value)}
              placeholder={iskanaCena ? String(Math.round(iskanaCena * 0.95)) : "напр. 85000"}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-lg"
            />
          </label>
          {procent !== null && procent !== 0 && (
            <p className="mt-1 text-xs text-slate-500">
              {procent > 0
                ? `${procent}% под исканата цена (${evro(iskanaCena!)})`
                : `${-procent}% над исканата цена (${evro(iskanaCena!)})`}
            </p>
          )}
          <label className="mt-3 block text-sm font-medium text-slate-900">
            Бележка (по желание)
            <textarea
              value={zabelezhka}
              onChange={(e) => setZabelezhka(e.target.value)}
              maxLength={500}
              rows={2}
              placeholder="напр. плащам веднага, без кредит"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <p className="mt-2 text-xs text-slate-500">
            Собственикът ще види цената, името и телефона ти и ще отговори
            тук. Предложението не е договор и не те задължава.
          </p>
          <div className="mt-3 flex gap-3">
            <button
              type="submit"
              disabled={pending}
              className="rounded-lg bg-slate-900 px-5 py-2.5 font-medium text-white hover:bg-slate-700 disabled:opacity-50"
            >
              {pending ? "Изпращам…" : "Изпрати предложението"}
            </button>
            <button
              type="button"
              onClick={() => setOtvoreno(false)}
              className="text-sm text-slate-500 underline"
            >
              Откажи
            </button>
          </div>
        </form>
      )}
      {greshka && <p className="mt-2 text-sm text-red-600">{greshka}</p>}
    </div>
  );
}
