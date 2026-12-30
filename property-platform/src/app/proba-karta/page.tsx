import { notFound } from "next/navigation";
import { AdminKarta } from "@/components/admin-karta/karta";
import type { KartaDanni, KartaObyava } from "@/lib/admin-karta";

// ВРЕМЕННО, само за проверка на вида в preview: измислени обяви, без база.
// Махва се преди сливане. В production връща 404.
export const metadata = { robots: { index: false, follow: false } };

export default function ProbaKarta() {
  if (process.env.VERCEL_ENV !== "preview") notFound();
  const gradove = [
    { n: "София", o: "София-град", m: "Столична", la: 42.6977, ln: 23.3219, v: false },
    { n: "Пловдив", o: "Пловдив", m: "Пловдив", la: 42.1354, ln: 24.7453, v: false },
    { n: "Гълъбово", o: "Пловдив", m: "Куклен", la: 42.0239, ln: 24.7138, v: true, pr: true as const },
    { n: "Куклен", o: "Пловдив", m: "Куклен", la: 42.0333, ln: 24.7833, v: false },
    { n: "Варна", o: "Варна", m: "Варна", la: 43.2141, ln: 27.9147, v: false },
  ];
  const kvartali = [{ n: "Лозенец", la: 42.669, ln: 23.32 }, { n: "Младост", la: 42.638, ln: 23.38 }, { n: "Център" }];
  const vidove = ["apartment", "house", "plot", "office"];
  const obyavi: KartaObyava[] = [];
  for (let i = 0; i < 260; i++) {
    const g = i % 7 === 0 ? 2 : i % 5 === 0 ? 3 : i % 3 === 0 ? 1 : i % 4 === 0 ? 4 : 0;
    const o: KartaObyava = {
      id: "00000000-0000-0000-0000-" + String(i).padStart(12, "0"),
      t: `Примерна обява ${i + 1}`,
      d: i % 4 === 0 ? "rent" : "sale",
      p: vidove[i % vidove.length],
      c: 30000 + i * 1000,
      a: 50 + (i % 90),
      s: i % 6 === 0,
      g,
    };
    if (g === 0) o.k = i % 3;
    if (g === 2 && i % 2 === 0) { o.la = 42.02385; o.ln = 24.71375; }
    obyavi.push(o);
  }
  const danni: KartaDanni = { gradove, kvartali, obyavi, bezMyasto: 0, sabrani: new Date().toISOString() };
  return <AdminKarta danni={danni} kluch={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? null} />;
}
