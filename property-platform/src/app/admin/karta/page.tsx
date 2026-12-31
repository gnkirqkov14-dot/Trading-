import type { Metadata } from "next";
import { requireAdmin } from "@/lib/supabase/dal";
import { danniZaKartata, tarsyatZaKartata } from "@/lib/admin-karta";
import { AdminKarta } from "@/components/admin-karta/karta";

export const metadata: Metadata = {
  title: "Карта на имотите (админ)",
  robots: { index: false, follow: false },
};

// Само за админ, докато собственикът не реши да я пусне за всички.
export default async function AdminKartaPage() {
  await requireAdmin();
  const [danni, tarsyat] = await Promise.all([danniZaKartata(), tarsyatZaKartata()]);
  return <AdminKarta danni={danni} kluch={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? null} tarsyat={tarsyat} />;
}
