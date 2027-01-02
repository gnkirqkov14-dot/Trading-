import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Едно отваряне на „Питай тук“: колко секунди е стояло отворено и колко
 * готови теми / написани въпроса е имало. Праща го браузърът при
 * затваряне (sendBeacon). Пише само сървърът (service role) в
 * `pomoshtnik_sesii` (миграция 20270102201047_pomoshtnik_admin.sql),
 * а базата сама пази граници срещу пълнене. Показва се в /admin/pomoshtnik.
 */
export async function POST(request: Request) {
  const admin = createAdminClient();
  if (!admin) return new Response(null, { status: 204 });

  let b: { posetitel?: unknown; sekundi?: unknown; gotovi?: unknown; svobodni?: unknown };
  try {
    b = (await request.json()) as typeof b;
  } catch {
    return new Response(null, { status: 400 });
  }
  const cyalo = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : 0);
  if (typeof b.posetitel !== "string" || cyalo(b.sekundi) < 1) return new Response(null, { status: 204 });

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  let eAdmin = false;
  if (user) {
    const { data } = await supabase.from("profiles").select("is_admin").eq("id", user.id).maybeSingle();
    eAdmin = Boolean((data as { is_admin?: boolean } | null)?.is_admin);
  }

  await admin.rpc("pomoshtnik_zapishi_sesiya", {
    p_posetitel: b.posetitel.slice(0, 40).toLowerCase(),
    p_vlyazal: Boolean(user),
    p_admin: eAdmin,
    p_sekundi: cyalo(b.sekundi),
    p_gotovi: cyalo(b.gotovi),
    p_svobodni: cyalo(b.svobodni),
  });
  return new Response(null, { status: 204 });
}
