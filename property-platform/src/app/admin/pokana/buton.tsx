"use client";

import { useFormStatus } from "react-dom";

/** Бутонът се заключва след първото натискане, за да не тръгнат няколко писма. */
export function IzpratiButon() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-lg bg-teal-700 px-5 py-2.5 font-semibold text-white hover:bg-teal-800 disabled:cursor-wait disabled:opacity-60"
    >
      {pending ? "Изпраща се…" : "Изпрати поканата"}
    </button>
  );
}
