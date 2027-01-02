import "server-only";

import { unstable_cache } from "next/cache";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import {
  PRAZNI_OTZIVI,
  PRIMERNI_OTZIVI,
  type PublichniOtzivi,
} from "@/lib/otzivi";

/** Клиент без бисквитки — само публични данни, за да може да се кешира. */
function anonKlient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

async function zaredi(limit: number): Promise<PublichniOtzivi> {
  try {
    const { data, error } = await anonKlient().rpc("otzivi_publichni", { p_limit: limit });
    if (error || !data) return PRAZNI_OTZIVI;
    const d = data as Partial<PublichniOtzivi>;
    return {
      sredno: d.sredno == null ? null : Number(d.sredno),
      broy: Number(d.broy ?? 0),
      otzivi: Array.isArray(d.otzivi) ? d.otzivi : [],
    };
  } catch {
    // Таблицата още я няма (преди сливането) или базата не отговаря:
    // секцията просто не се показва.
    return PRAZNI_OTZIVI;
  }
}

const keshirani = unstable_cache(zaredi, ["otzivi-publichni-v1"], {
  revalidate: 600,
  tags: ["otzivi"],
});

/**
 * Публичните отзиви. `primerni` (от ?primerni-otzivi=1) показва примерни,
 * за да се види секцията, докато няма истински.
 */
export async function getPublichniOtzivi(
  limit = 12,
  primerni = false,
): Promise<PublichniOtzivi & { primerni: boolean }> {
  const istinski = await keshirani(limit);
  if (primerni && istinski.otzivi.length === 0) {
    return { ...PRIMERNI_OTZIVI, primerni: true };
  }
  return { ...istinski, primerni: false };
}
