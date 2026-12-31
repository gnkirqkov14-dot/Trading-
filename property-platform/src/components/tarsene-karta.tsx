import Link from "next/link";
import {
  budzhetTekst,
  faktiNaTarsene,
  mestoNaTarsene,
  predi,
  zaglavieNaTarsene,
  type TarseneKarta,
} from "@/lib/tarseniya";

export function TarseneKartaView({ t }: { t: TarseneKarta }) {
  const fakti = faktiNaTarsene(t);
  return (
    <Link
      href={`/tarsya-imot/${t.id}`}
      className="group flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-accent-300 hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="rounded-full bg-accent-50 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-accent-700">
          {t.vid_sdelka === "rent" ? "Търси наем" : "Търси покупка"}
        </span>
        <span className="shrink-0 text-xs text-slate-400">
          {t.moe ? "Твоето · " : ""}
          {predi(t.created_at)}
        </span>
      </div>
      <p className="text-lg font-bold text-slate-900">{zaglavieNaTarsene(t)}</p>
      <p className="text-sm font-medium text-slate-700">{mestoNaTarsene(t)}</p>
      <p className="text-sm text-slate-600">
        <span className="font-semibold text-slate-900">{budzhetTekst(t)}</span>
        {fakti.length > 0 && ` · ${fakti.join(" · ")}`}
      </p>
      {t.iziskvaniya && (
        <p className="line-clamp-3 text-sm text-slate-500">{t.iziskvaniya}</p>
      )}
      <span className="mt-auto pt-2 text-sm font-bold text-accent-700 group-hover:underline">
        {t.moe ? "Виж търсенето" : "Имам такъв имот →"}
      </span>
    </Link>
  );
}
