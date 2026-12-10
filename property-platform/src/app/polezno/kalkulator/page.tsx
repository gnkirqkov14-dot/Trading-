import type { Metadata } from "next";
import Link from "next/link";
import { KalkulatorRazhodi } from "@/components/polezno/kalkulator";

export const metadata: Metadata = {
  title: "Калкулатор: колко струва покупката на имот (2026)",
  description:
    "Изчисли местния данък, нотариалната такса и вписването при покупка на имот. Актуално за 2026 г., в евро.",
  alternates: { canonical: "/polezno/kalkulator" },
};

export default function KalkulatorPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <nav className="text-sm text-slate-500">
        <Link href="/polezno" className="hover:text-slate-900">
          Полезно
        </Link>{" "}
        › Калкулатор
      </nav>
      <h1 className="mt-3 text-3xl font-semibold text-slate-900 sm:text-4xl">
        Колко струва покупката освен цената
      </h1>
      <p className="mt-3 max-w-2xl text-lg text-slate-600">
        Напиши цената и избери общината. Ще видиш местния данък, таксата на
        нотариуса и вписването, по тарифите за 2026 г.
      </p>
      <div className="mt-8">
        <KalkulatorRazhodi />
      </div>
      <p className="mt-8 text-sm text-slate-500">
        Местният данък е по Закона за местните данъци и таксите (чл. 46–47),
        нотариалната такса по Тарифата към Закона за нотариусите, вписването
        по тарифата на Агенцията по вписванията. Проверено на 09.12.2026.{" "}
        <Link href="/polezno/razhodi-pri-pokupka" className="text-brand-700 underline">
          Обяснение на разходите
        </Link>
      </p>
    </div>
  );
}
