import type { Metadata } from "next";
import { danniZaPublichnataKarta } from "@/lib/admin-karta";
import { AdminKarta } from "@/components/admin-karta/karta";

export const metadata: Metadata = {
  title: "Карта на имотите",
  description:
    "Обяви за продажба и наем на картата на България, по области, градове и квартали. Парцели от кадастъра и ток наблизо.",
  alternates: { canonical: "/karta" },
};

// Данните идват от кеша (10 минути), затова страницата не натоварва базата.
export const revalidate = 600;

export default async function KartaPage() {
  const danni = await danniZaPublichnataKarta();
  return <AdminKarta danni={danni} kluch={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? null} admin={false} />;
}
