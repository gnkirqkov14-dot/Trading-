import { test } from "node:test";
import assert from "node:assert/strict";
import { sasedniKvartali } from "./sasedni-kvartali";

test("ръчният списък за Пловдив е първи, само квартали с обяви", () => {
  const kv = [
    { id: "zf", ime: "Захарна фабрика" },
    { id: "hs", ime: "Христо Смирненски" },
    { id: "ma", ime: "Мараша" },
    { id: "tr", ime: "Тракия" },
  ];
  assert.deepEqual(sasedniKvartali("Пловдив", "zf", kv), ["hs", "ma"]);
});

test("по координати за другите градове, до 3 км", () => {
  const kv = [
    { id: "a", ime: "А", lat: 42.7, lng: 23.3 },
    { id: "b", ime: "Б", lat: 42.71, lng: 23.3 },
    { id: "c", ime: "В", lat: 42.69, lng: 23.31 },
    { id: "d", ime: "Г", lat: 42.8, lng: 23.3 },
  ];
  assert.deepEqual(sasedniKvartali("София", "a", kv), ["b", "c"]);
});
