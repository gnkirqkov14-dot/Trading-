"use client";

import { useActionState } from "react";
import { izpratiMolbaMahniKontakt } from "@/lib/actions/mahni-kontakt";

const pole =
  "w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-slate-900 focus:outline-none";

export function MahniKontaktForma() {
  const [sastoyanie, deystvie, chaka] = useActionState(
    izpratiMolbaMahniKontakt,
    null,
  );

  if (sastoyanie && "ok" in sastoyanie) {
    return (
      <p className="rounded-lg bg-emerald-50 p-4 text-emerald-800">
        Получихме молбата. Ще махнем контакта до 3 работни дни и ще ти пишем,
        ако си оставил имейл.
      </p>
    );
  }

  return (
    <form action={deystvie} className="flex flex-col gap-4">
      <input
        type="text"
        name="uebsait"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="hidden"
      />
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Телефон, който да махнем *
        <input name="telefon" type="tel" required className={pole} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Име
        <input name="ime" type="text" className={pole} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Имейл за отговор
        <input name="email" type="email" className={pole} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Линк към обявата (ако го имаш)
        <input name="obyava" type="text" className={pole} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Бележка
        <textarea name="belezhka" rows={3} className={pole} />
      </label>
      {sastoyanie && "error" in sastoyanie && (
        <p role="alert" className="text-sm text-red-700">
          {sastoyanie.error}
        </p>
      )}
      <button
        type="submit"
        disabled={chaka}
        className="self-start rounded-lg bg-slate-900 px-5 py-2.5 font-medium text-white hover:bg-slate-700 disabled:opacity-60"
      >
        {chaka ? "Изпращаме…" : "Изпрати молбата"}
      </button>
    </form>
  );
}
