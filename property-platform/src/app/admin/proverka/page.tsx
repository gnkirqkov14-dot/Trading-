import type { Metadata } from "next";
import { requireAdmin } from "@/lib/supabase/dal";
import { ProverkaImot } from "@/components/admin-karta/proverka";

export const metadata: Metadata = {
  title: "Провери имот лесно (тест)",
  robots: { index: false, follow: false },
};

// ТЕСТ, само за админ. Справката за тежести е примерна.
export default async function ProverkaPage() {
  await requireAdmin();
  return <ProverkaImot kluch={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? null} />;
}
