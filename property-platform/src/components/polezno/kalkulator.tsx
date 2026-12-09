"use client";

import { useState } from "react";
import {
  MAX_DANAK,
  MIN_DANAK,
  OBSHTINI,
  evro,
  smetniRazhodi,
} from "@/lib/razhodi-pokupka";

const DRUGA = "drugа";

function chislo(tekst: string) {
  const n = Number(tekst.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function KalkulatorRazhodi() {
  const [cena, setCena] = useState("100000");
  const [ocenka, setOcenka] = useState("");
  const [obshtina, setObshtina] = useState("София");
  const [drugProcent, setDrugProcent] = useState("2.5");

  const procent =
    obshtina === DRUGA
      ? chislo(drugProcent)
      : (OBSHTINI.find((o) => o.ime === obshtina)?.procent ?? MAX_DANAK);
  const r = smetniRazhodi(chislo(cena), chislo(ocenka), procent);

  const pole =
    "mt-1 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-lg text-slate-900 focus:border-brand-500 focus:outline-none";

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <label className="block">
          <span className="font-semibold text-slate-800">Цена на имота (€)</span>
          <input
            inputMode="decimal"
            className={pole}
            value={cena}
            onChange={(e) => setCena(e.target.value)}
          />
        </label>
        <label className="block">
          <span className="font-semibold text-slate-800">
            Данъчна оценка (€), ако я знаеш
          </span>
          <input
            inputMode="decimal"
            className={pole}
            placeholder="Не е задължително"
            value={ocenka}
            onChange={(e) => setOcenka(e.target.value)}
          />
          <span className="mt-1 block text-sm text-slate-500">
            Ако е по-висока от цената, данъкът и таксите се смятат върху нея.
          </span>
        </label>
        <label className="block">
          <span className="font-semibold text-slate-800">Община</span>
          <select
            className={pole}
            value={obshtina}
            onChange={(e) => setObshtina(e.target.value)}
          >
            {OBSHTINI.map((o) => (
              <option key={o.ime} value={o.ime}>
                {o.ime} ({String(o.procent).replace(".", ",")}%)
              </option>
            ))}
            <option value={DRUGA}>Друга община</option>
          </select>
        </label>
        {obshtina === DRUGA && (
          <label className="block">
            <span className="font-semibold text-slate-800">
              Местен данък на общината (%)
            </span>
            <input
              inputMode="decimal"
              className={pole}
              value={drugProcent}
              onChange={(e) => setDrugProcent(e.target.value)}
            />
            <span className="mt-1 block text-sm text-slate-500">
              Между {String(MIN_DANAK).replace(".", ",")}% и {MAX_DANAK}%. Точният
              размер е в наредбата за местните данъци на общината.
            </span>
          </label>
        )}
      </div>

      <div className="rounded-2xl bg-brand-900 p-6 text-white shadow-lg">
        <p className="text-sm font-semibold uppercase tracking-wide text-brand-200">
          Освен цената ще платиш
        </p>
        <p className="mt-1 text-4xl font-bold">{evro(r.obshto)}</p>
        <dl className="mt-5 space-y-3 text-[0.98rem]">
          <div className="flex justify-between gap-4 border-b border-white/15 pb-3">
            <dt>Местен данък ({String(procent).replace(".", ",")}%)</dt>
            <dd className="font-semibold">{evro(r.danak)}</dd>
          </div>
          <div className="flex justify-between gap-4 border-b border-white/15 pb-3">
            <dt>Нотариус (с ДДС)</dt>
            <dd className="font-semibold">{evro(r.notarius)}</dd>
          </div>
          <div className="flex justify-between gap-4 border-b border-white/15 pb-3">
            <dt>Вписване (0,1%)</dt>
            <dd className="font-semibold">{evro(r.vpisvane)}</dd>
          </div>
        </dl>
        {r.broker.ot > 0 && (
          <div className="mt-5 rounded-xl bg-accent-500/20 p-4">
            <p className="font-semibold text-accent-200">
              Директно от собственик спестяваш
            </p>
            <p className="mt-1 text-2xl font-bold">
              {evro(r.broker.ot)} – {evro(r.broker.do)}
            </p>
            <p className="mt-1 text-sm text-brand-100">
              Толкова е обичайната комисиона на брокер (2–3% от цената).
            </p>
          </div>
        )}
        <p className="mt-5 text-xs text-brand-200">
          Сметката е ориентировъчна. Дребни такси (скица, удостоверения) и
          адвокат не са включени.
        </p>
      </div>
    </div>
  );
}
