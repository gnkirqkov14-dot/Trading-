import Link from "next/link";
import { jsonLdZaScript } from "@/lib/json-ld";
import {
  MIN_OBYAVI_ZA_CENA,
  type CeniGrupa,
  type EtapKlyuch,
  type StaiKlyuch,
  type Statistika,
} from "@/lib/ceni-kvm";

export const sayt = process.env.NEXT_PUBLIC_SITE_URL ?? "https://imotpoint.com";

export function evro(n: number) {
  return `${n.toLocaleString("bg-BG")} €`;
}

export function naKvm(n: number) {
  return `${n.toLocaleString("bg-BG")} €/кв.м`;
}

/** „декември 2026“ — месецът, към който са сметнати цените. */
export function mesec(iso: string) {
  return new Date(iso).toLocaleDateString("bg-BG", {
    month: "long",
    year: "numeric",
    timeZone: "Europe/Sofia",
  }).replace(/\s*г\.?$/, "");
}

export function denMesec(iso: string) {
  return new Date(iso).toLocaleDateString("bg-BG", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Sofia",
  });
}

/** Продажба на апартаменти с достатъчно обяви за средна цена, иначе null. */
export function prodazhba(g: CeniGrupa): Statistika | null {
  const s = g.po_vid["sale:apartment"];
  return s && s.broy >= MIN_OBYAVI_ZA_CENA ? s : null;
}

export function naem(g: CeniGrupa): Statistika | null {
  const s = g.po_vid["rent:apartment"];
  return s && s.broy >= MIN_OBYAVI_ZA_CENA ? s : null;
}

export function razlika(stoynost: number, sredno: number) {
  const pct = Math.round((stoynost / sredno - 1) * 100);
  if (Math.abs(pct) < 2) return { tekst: "колкото средното", klas: "text-slate-500" };
  return pct > 0
    ? { tekst: `+${pct}% над средното`, klas: "text-rose-700" }
    : { tekst: `${pct}% под средното`, klas: "text-emerald-700" };
}

const STAI: { k: StaiKlyuch; ime: string }[] = [
  { k: "1", ime: "Едностайни" },
  { k: "2", ime: "Двустайни" },
  { k: "3", ime: "Тристайни" },
  { k: "4+", ime: "Многостайни" },
];

export function Karta({
  etiket,
  stoynost,
  pod,
  tamna,
}: {
  etiket: string;
  stoynost: string;
  pod?: React.ReactNode;
  tamna?: boolean;
}) {
  return (
    <div
      className={
        tamna
          ? "rounded-2xl bg-brand-600 p-5 text-white"
          : "rounded-2xl border border-slate-200 bg-white p-5"
      }
    >
      <p className={tamna ? "text-sm text-white/75" : "text-sm text-slate-500"}>
        {etiket}
      </p>
      <p className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
        {stoynost}
      </p>
      {pod && (
        <p className={tamna ? "mt-1 text-sm text-white/75" : "mt-1 text-sm text-slate-500"}>
          {pod}
        </p>
      )}
    </div>
  );
}

export function PoStai({ g, kade }: { g: CeniGrupa; kade: string }) {
  const redove = STAI.map(({ k, ime }) => ({ ime, s: g.po_stai[k] })).filter(
    (r): r is { ime: string; s: Statistika } =>
      Boolean(r.s && r.s.broy >= MIN_OBYAVI_ZA_CENA),
  );
  if (!redove.length) return null;
  return (
    <section className="mt-10">
      <h2 className="text-lg font-semibold text-slate-900">
        Цени по брой стаи {kade}
      </h2>
      <div className="mt-3 overflow-x-auto rounded-2xl border border-slate-200">
        <table className="w-full min-w-[480px] text-left text-sm">
          <thead className="bg-slate-50 text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">Апартамент</th>
              <th className="px-4 py-3 font-medium">Средна цена на кв.м</th>
              <th className="px-4 py-3 font-medium">Средна цена</th>
              <th className="px-4 py-3 font-medium">Средна площ</th>
              <th className="px-4 py-3 font-medium">Обяви</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {redove.map(({ ime, s }) => (
              <tr key={ime}>
                <td className="px-4 py-3 font-medium text-slate-900">{ime}</td>
                <td className="px-4 py-3">{naKvm(s.sredna)}</td>
                <td className="px-4 py-3">{evro(s.srednaCena)}</td>
                <td className="px-4 py-3">{s.srednaPlosht} кв.м</td>
                <td className="px-4 py-3 text-slate-500">{s.broy}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const ETAPI: { k: EtapKlyuch; ime: string; pod: string }[] = [
  { k: "stroezh", ime: "Ново, в строеж", pod: "до акт 14 или 15" },
  { k: "akt16", ime: "Ново, готово", pod: "с акт 16" },
  { k: "drugo", ime: "Стари сгради", pod: "или без посочен етап" },
];

function Kletka({ s }: { s: Statistika | undefined }) {
  if (!s || s.broy < MIN_OBYAVI_ZA_CENA) {
    return <td className="px-4 py-3 text-slate-400">—</td>;
  }
  return (
    <td className="px-4 py-3">
      <span className="font-medium text-slate-900">{naKvm(s.sredna)}</span>
      <span className="block text-xs text-slate-500">{s.broy} обяви</span>
    </td>
  );
}

export function PoEtap({ g, kade }: { g: CeniGrupa; kade: string }) {
  const redove = ETAPI.map((e) => ({ ...e, c: g.po_etap?.[e.k] })).filter(
    (r) => (r.c?.vsichki?.broy ?? 0) >= MIN_OBYAVI_ZA_CENA,
  );
  // Една група сама не казва нищо ново спрямо средната цена.
  if (redove.length < 2) return null;
  return (
    <section className="mt-10">
      <h2 className="text-lg font-semibold text-slate-900">
        Ново строителство, акт 16 и обзавеждане {kade}
      </h2>
      <p className="mt-1 text-sm text-slate-500">
        Средна цена на кв.м според етапа на сградата и дали апартаментът е обзаведен.
      </p>
      <div className="mt-3 overflow-x-auto rounded-2xl border border-slate-200">
        <table className="w-full min-w-[520px] text-left text-sm">
          <thead className="bg-slate-50 text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">Сграда</th>
              <th className="px-4 py-3 font-medium">Всички</th>
              <th className="px-4 py-3 font-medium">Необзаведени</th>
              <th className="px-4 py-3 font-medium">Обзаведени</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {redove.map(({ k, ime, pod, c }) => (
              <tr key={k}>
                <td className="px-4 py-3">
                  <span className="font-medium text-slate-900">{ime}</span>
                  <span className="block text-xs text-slate-500">{pod}</span>
                </td>
                <Kletka s={c?.vsichki} />
                <Kletka s={c?.ne} />
                <Kletka s={c?.da} />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-slate-500">
        „—“ значи, че обявите са под {MIN_OBYAVI_ZA_CENA} и средната цена би била случайна.
        В „Всички“ влизат и обявите, в които не е посочено дали има обзавеждане.
      </p>
    </section>
  );
}

export function Metodika({ smetnato }: { smetnato: string }) {
  return (
    <section className="mt-12 rounded-2xl bg-slate-50 p-5 text-sm text-slate-600">
      <h2 className="font-semibold text-slate-900">Как са сметнати цените</h2>
      <p className="mt-2">
        Цените са от активните обяви за продажба на апартаменти в
        imotpoint.com към {denMesec(smetnato)} Средната цена на кв.м е
        средното на цената, разделена на площта, без най-евтините и
        най-скъпите 10% от обявите, за да не я кривят единични крайности.
        Показваме средна цена само при поне {MIN_OBYAVI_ZA_CENA} обяви.
        Това са исканите цени в обявите, не цени на сключени сделки — те
        обикновено са с няколко процента по-ниски. Числата се обновяват
        няколко пъти на ден.
      </p>
    </section>
  );
}

export function Patechka({
  chasti,
}: {
  chasti: { ime: string; href?: string }[];
}) {
  const ld = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: chasti.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.ime,
      ...(c.href ? { item: `${sayt}${c.href}` } : {}),
    })),
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdZaScript(ld),
        }}
      />
      <nav aria-label="Пътечка" className="mb-3 text-sm text-slate-500">
        {chasti.map((c, i) => (
          <span key={c.ime}>
            {i > 0 && " › "}
            {c.href && i < chasti.length - 1 ? (
              <Link href={c.href} className="hover:underline">
                {c.ime}
              </Link>
            ) : (
              <span className="text-slate-700">{c.ime}</span>
            )}
          </span>
        ))}
      </nav>
    </>
  );
}
