import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/types/database";

/**
 * Клиент със service role ключа: минава покрай RLS. Само на сървъра и само
 * за записи, които браузърът не бива да може да прави (абонаментите от
 * уебхука на Stripe, съгласията преди плащане, молбите за махане на
 * контакт). Връща null, ако ключът не е зададен.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
