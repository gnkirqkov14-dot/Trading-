import { test } from "node:test";
import assert from "node:assert/strict";
import { godenZaCena, grupa, slugKvartal, statistika, type CeniRed } from "./ceni-smetki";

const red = (price: number, area: number, rooms = 2, type: CeniRed["type"] = "sale"): CeniRed => ({
  type,
  property_type: "apartment",
  price,
  area_sqm: area,
  rooms,
  neighborhood_id: "k1",
  neighborhoods: { id: "k1", name: "Кършияка" },
});

test("латински адрес на квартал", () => {
  assert.equal(slugKvartal("Кършияка"), "karshiyaka");
  assert.equal(slugKvartal("Кючук Париж"), "kyuchuk-parizh");
  assert.equal(slugKvartal("Каменица 2"), "kamenitsa-2");
  assert.equal(slugKvartal("Индустриална зона - Тракия"), "industrialna-zona-trakiya");
  assert.equal(slugKvartal("Щастливец"), "shtastlivets");
});

test("явни грешки в цената не влизат", () => {
  assert.equal(godenZaCena(red(500, 70)), false); // наем, сложен като продажба
  assert.equal(godenZaCena(red(100000, 70)), true);
  assert.equal(godenZaCena(red(0, 70)), false);
});

test("средна без крайните 10% и медиана", () => {
  const redove = [1000, 1100, 1200, 1300, 1400, 1500, 1600, 1700, 1800, 9000].map((p) => ({
    ...red(p * 100, 100),
    price: p * 100,
  }));
  const s = statistika(redove)!;
  assert.equal(s.broy, 10);
  assert.equal(s.mediana, 1450);
  assert.equal(s.sredna, 1450); // 9000 и 1000 отпадат
  assert.equal(s.max, 9000);
});

test("групиране по вид и стаи", () => {
  const g = grupa([red(100000, 50, 1), red(150000, 75, 2), red(500, 50, 2, "rent")]);
  assert.equal(g.po_vid["sale:apartment"]?.broy, 2);
  assert.equal(g.po_vid["rent:apartment"]?.sredna, 10);
  assert.equal(g.po_stai["1"]?.broy, 1);
  assert.equal(g.po_stai["2"]?.sredna, 2000);
});

test("групиране по етап на сградата и обзавеждане", () => {
  const g = grupa([
    { ...red(100000, 50), construction_stage: "building", is_furnished: false },
    { ...red(120000, 50), construction_stage: "act14", is_furnished: null },
    { ...red(150000, 50), construction_stage: "act16", is_furnished: true },
    { ...red(90000, 50), construction_stage: null, is_furnished: true },
    { ...red(500, 50), construction_stage: "act16", type: "rent" },
  ]);
  assert.equal(g.po_etap?.stroezh?.vsichki?.broy, 2);
  assert.equal(g.po_etap?.stroezh?.ne?.sredna, 2000);
  assert.equal(g.po_etap?.stroezh?.da, undefined);
  assert.equal(g.po_etap?.akt16?.da?.sredna, 3000);
  assert.equal(g.po_etap?.drugo?.vsichki?.broy, 1);
});
