import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Парцели от кадастъра (АГКК, INSPIRE) за админската карта.
 *
 * Браузърът първо пита кадастъра направо. Ако той не пуска чужди сайтове
 * (CORS) или не отговаря, картата идва тук и сървърът пита вместо нея.
 * Само за админи, само два вида заявки: парцелите в един малък правоъгълник
 * или един парцел по идентификатор. Нищо не се пази в нашата база.
 */

const INSPIRE =
  "https://inspire.cadastre.bg/arcgis/rest/services/Cadastral_Parcel/MapServer/0/query";

const ID_RE = /^\d{5}\.\d{1,4}\.\d{1,4}(\.\d{1,4}){0,2}$/;

export async function GET(request: Request) {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Влез отново." }, { status: 401 });
  const { data: admin } = await db.rpc("is_admin");
  if (!admin) return NextResponse.json({ error: "Само за админ." }, { status: 403 });

  const url = new URL(request.url);
  const params = new URLSearchParams({
    outFields: "nationalcadastralref,areavalue",
    returnGeometry: "true",
    outSR: "4326",
    f: "geojson",
  });

  const id = url.searchParams.get("id")?.trim();
  const bbox = url.searchParams.get("bbox");
  if (id) {
    if (!ID_RE.test(id)) return NextResponse.json({ error: "Невалиден идентификатор." }, { status: 400 });
    params.set("where", `nationalcadastralref='${id}'`);
  } else if (bbox) {
    const b = bbox.split(",").map(Number);
    if (b.length !== 4 || b.some((x) => !Number.isFinite(x))) {
      return NextResponse.json({ error: "Невалиден правоъгълник." }, { status: 400 });
    }
    const [w, s, e, n] = b;
    // Около 1,5 × 1,5 км най-много: при по-голямо картата и без това не рисува.
    if (e - w > 0.03 || n - s > 0.02 || w < 22 || e > 29 || s < 41 || n > 44.5) {
      return NextResponse.json({ error: "Приближи картата." }, { status: 400 });
    }
    params.set("geometry", b.map((x) => x.toFixed(6)).join(","));
    params.set("geometryType", "esriGeometryEnvelope");
    params.set("inSR", "4326");
    params.set("spatialRel", "esriSpatialRelIntersects");
    params.set("resultRecordCount", "1500");
  } else {
    return NextResponse.json({ error: "Липсва заявка." }, { status: 400 });
  }

  try {
    const r = await fetch(`${INSPIRE}?${params}`, {
      signal: AbortSignal.timeout(15000),
      headers: { accept: "application/geo+json, application/json" },
    });
    if (!r.ok) return NextResponse.json({ error: `Кадастърът върна ${r.status}.` }, { status: 502 });
    const tekst = await r.text();
    return new Response(tekst, {
      headers: {
        "content-type": "application/geo+json; charset=utf-8",
        "cache-control": "private, max-age=3600",
      },
    });
  } catch {
    return NextResponse.json({ error: "Кадастърът не отговаря." }, { status: 504 });
  }
}
