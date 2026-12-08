import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { zapishiStapka } from "@/lib/funiya-server";
import { STAPKI_OT_BRAUZARA, UUID_RE, type Stapka } from "@/lib/funiya";

/**
 * Стъпка от пътя към абонамента, съобщена от браузъра (components/funiya).
 * Ботове и админи не се броят. Отговорът винаги е 204 — браузърът не чака
 * и не показва нищо.
 */

// Същите програми като в proxy.ts плюс търсачките и прегледите на линкове.
const BOT =
  /bot|crawl|spider|slurp|preview|lighthouse|python-requests|python-urllib|aiohttp|httpx|scrapy|curl\/|wget|go-http-client|okhttp|java\/|apache-httpclient|libwww-perl|node-fetch|axios|undici|php\/|guzzle|headlesschrome|phantomjs|puppeteer|playwright|selenium/i;

const NISHTO = () => new Response(null, { status: 204 });

export async function POST(request: Request) {
  const ua = request.headers.get("user-agent") ?? "";
  if (!ua || BOT.test(ua)) return NISHTO();

  let tyalo: Record<string, unknown>;
  try {
    tyalo = (await request.json()) as Record<string, unknown>;
  } catch {
    return NISHTO();
  }

  const stapka = String(tyalo.stapka ?? "") as Stapka;
  if (!STAPKI_OT_BRAUZARA.has(stapka)) return NISHTO();

  const posetitel =
    typeof tyalo.posetitel === "string" && UUID_RE.test(tyalo.posetitel)
      ? tyalo.posetitel
      : null;
  if (!posetitel) return NISHTO();

  const listing =
    typeof tyalo.listing_id === "string" && UUID_RE.test(tyalo.listing_id)
      ? tyalo.listing_id
      : null;
  const iztochnik =
    typeof tyalo.iztochnik === "string"
      ? tyalo.iztochnik.replace(/[^a-z0-9_-]/gi, "").slice(0, 40) || null
      : null;

  const admin = createAdminClient();
  if (!admin) return NISHTO();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) {
    const { data: profil } = await admin
      .from("profiles")
      .select("is_admin")
      .eq("id", user.id)
      .maybeSingle();
    if (profil?.is_admin) return NISHTO();
  }

  await zapishiStapka(
    {
      stapka,
      posetitel,
      user_id: user?.id ?? null,
      listing_id: listing,
      iztochnik,
    },
    admin,
  );
  return NISHTO();
}
