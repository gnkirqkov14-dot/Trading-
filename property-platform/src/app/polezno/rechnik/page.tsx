import type { Metadata } from "next";
import Link from "next/link";
import { RECHNIK } from "@/lib/polezno";

export const metadata: Metadata = {
  title: "Речник на думите при сделки с имоти",
  description:
    "Какво значат тежест, задатък, данъчна оценка, Акт 16, вписване и други думи от документите за имот. На прост език.",
  alternates: { canonical: "/polezno/rechnik" },
};

export default function RechnikPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <nav className="text-sm text-slate-500">
        <Link href="/polezno" className="hover:text-slate-900">
          Полезно
        </Link>{" "}
        › Речник
      </nav>
      <h1 className="mt-3 text-3xl font-semibold text-slate-900 sm:text-4xl">
        Речник на думите
      </h1>
      <p className="mt-3 text-lg text-slate-600">
        Думите, които ще срещнеш в документите и при нотариуса, обяснени с
        едно-две изречения.
      </p>
      <dl className="mt-8 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
        {RECHNIK.map((d) => (
          <div key={d.duma} className="p-5">
            <dt className="font-semibold text-slate-900">{d.duma}</dt>
            <dd className="mt-1 text-slate-600">{d.znachenie}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
