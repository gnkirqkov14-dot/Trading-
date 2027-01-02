import type { ReactNode } from "react";
import type { Kartinka } from "@/lib/pomoshtnik-tarsene";

/**
 * Картинките „къде да натиснеш“ в чата на помощника. Нарисувани са с
 * код по истинските екрани на сайта (същите надписи и цветове), а не са
 * снимки: остри са на всеки телефон, не тежат и не остаряват тихо при
 * смяна на цвят. Мястото за натискане е оградено с пулсиращ зелен кръг.
 * При промяна на надпис в сайта се пипа и тук.
 */

const OPIS: Record<Kartinka, string> = {
  publikuvai: "Горе вдясно: „Публикувай обява“",
  vhod: "Регистрация: с Google или с имейл",
  cena: "Във формата: полето „Цена (€)“",
  opisanie: "Във формата: полето „Описание“",
  snimki: "Най-долу: снимките и „Публикувай обявата“",
  "predlozhi-cena": "В обявата, под цената: „Предложи цена“",
  filtri: "В обявите: Продажба / Наем и „Филтри“",
};

function Tuk({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span className={`relative inline-flex ${className}`}>
      <span className="pomoshtnik-tuk absolute -inset-1.5 rounded-xl ring-[3px] ring-[#15966F]" aria-hidden />
      {children}
    </span>
  );
}

function Pole({ etiket, stoynost, tuk, visoko }: { etiket: string; stoynost?: string; tuk?: boolean; visoko?: boolean }) {
  const pole = (
    <span className={`block w-full rounded-md border border-slate-300 bg-white px-2 text-[10px] text-slate-500 ${visoko ? "h-10 pt-1" : "h-6 leading-6"}`}>
      {stoynost ?? ""}
    </span>
  );
  return (
    <div className="space-y-0.5">
      <p className="text-[10px] font-medium text-slate-700">{etiket}</p>
      {tuk ? <Tuk className="w-full">{pole}</Tuk> : pole}
    </div>
  );
}

function Glava() {
  return (
    <div className="flex items-center justify-between border-b border-slate-100 px-2.5 py-2">
      <span className="text-[11px] font-extrabold text-[#1a5180]">imotpoint</span>
      <span className="text-[10px] text-slate-400">☰</span>
    </div>
  );
}

function Sadarzhanie({ id }: { id: Kartinka }) {
  switch (id) {
    case "publikuvai":
      return (
        <>
          <div className="flex items-center justify-between border-b border-slate-100 px-2.5 py-2">
            <span className="text-[11px] font-extrabold text-[#1a5180]">imotpoint</span>
            <Tuk>
              <span className="rounded-lg bg-[#2bb98c] px-2 py-1 text-[10px] font-bold text-white">+ Публикувай обява</span>
            </Tuk>
          </div>
          <div className="space-y-1.5 p-2.5">
            <div className="h-14 rounded-lg bg-slate-100" />
            <div className="h-2 w-2/3 rounded bg-slate-200" />
            <div className="h-2 w-1/2 rounded bg-slate-200" />
          </div>
        </>
      );
    case "vhod":
      return (
        <>
          <Glava />
          <div className="space-y-2 p-2.5">
            <p className="text-center text-[12px] font-bold text-slate-800">Регистрация</p>
            <Tuk className="w-full">
              <span className="block w-full rounded-md border border-slate-300 bg-white py-1.5 text-center text-[10px] font-semibold text-slate-700">
                <span className="font-bold text-[#4285F4]">G</span> Продължи с Google
              </span>
            </Tuk>
            <p className="text-center text-[9px] text-slate-400">или с имейл</p>
            <Pole etiket="Имейл" />
            <Pole etiket="Парола" />
            <span className="block rounded-md bg-slate-900 py-1.5 text-center text-[10px] font-semibold text-white">Регистрирай се</span>
          </div>
        </>
      );
    case "cena":
      return (
        <>
          <Glava />
          <div className="grid grid-cols-2 gap-2 p-2.5">
            <Pole etiket="Населено място" stoynost="Пловдив" />
            <Pole etiket="Квартал" stoynost="Кършияка" />
            <Pole etiket="Цена (€)" stoynost="95 000" tuk />
            <Pole etiket="Кв.м" stoynost="65" />
          </div>
        </>
      );
    case "opisanie":
      return (
        <>
          <Glava />
          <div className="space-y-2 p-2.5">
            <Pole etiket="Заглавие" stoynost="Двустаен в Кършияка" />
            <Pole etiket="Описание" stoynost="Светъл, южно изложение, близо до парк…" tuk visoko />
          </div>
        </>
      );
    case "snimki":
      return (
        <>
          <Glava />
          <div className="space-y-2 p-2.5">
            <Tuk className="w-full">
              <span className="flex w-full items-center justify-center gap-1 rounded-md border-2 border-dashed border-slate-300 py-3 text-[10px] font-semibold text-slate-600">
                📷 Добави снимки
              </span>
            </Tuk>
            <div className="grid grid-cols-4 gap-1">
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className="aspect-square rounded bg-slate-200" />
              ))}
            </div>
            <span className="block rounded-md bg-slate-900 py-1.5 text-center text-[10px] font-semibold text-white">Публикувай обявата</span>
          </div>
        </>
      );
    case "predlozhi-cena":
      return (
        <>
          <Glava />
          <div className="space-y-1.5 p-2.5">
            <div className="h-14 rounded-lg bg-slate-200" />
            <p className="text-[11px] font-semibold text-slate-800">Двустаен, Кършияка</p>
            <p className="text-[13px] font-extrabold text-slate-900">95 000 €</p>
            <Tuk>
              <span className="rounded-md border-2 border-slate-900 px-2.5 py-1 text-[10px] font-semibold text-slate-900">Предложи цена</span>
            </Tuk>
          </div>
        </>
      );
    case "filtri":
      return (
        <>
          <Glava />
          <div className="space-y-2 p-2.5">
            <Tuk className="w-full">
              <span className="flex w-full gap-1 rounded-full bg-slate-100 p-0.5 text-[10px] font-semibold">
                <span className="flex-1 rounded-full py-1 text-center text-slate-500">Всички</span>
                <span className="flex-1 rounded-full bg-white py-1 text-center text-slate-900 shadow-sm">Продажба</span>
                <span className="flex-1 rounded-full py-1 text-center text-slate-500">Наем</span>
              </span>
            </Tuk>
            <div className="flex gap-1.5">
              <span className="flex-1 rounded-md border border-slate-300 px-2 py-1 text-[10px] text-slate-500">Пловдив</span>
              <span className="rounded-md bg-slate-900 px-2 py-1 text-[10px] font-semibold text-white">Филтри</span>
            </div>
            <div className="h-10 rounded-lg bg-slate-100" />
          </div>
        </>
      );
  }
}

export function PomoshtnikEkran({ id }: { id: Kartinka }) {
  return (
    <figure className="w-[230px] overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
      <div className="pointer-events-none select-none" aria-hidden>
        <Sadarzhanie id={id} />
      </div>
      <figcaption className="border-t border-slate-100 bg-[#ecfaf4] px-2.5 py-1.5 text-[11px] font-semibold text-[#17614b]">
        👆 {OPIS[id]}
      </figcaption>
    </figure>
  );
}
