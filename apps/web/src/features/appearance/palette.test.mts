import assert from "node:assert/strict";
import test from "node:test";
import { defaultColors, isDark, isHex, palettes, parseColors } from "./palette.ts";

test("usa os quatro tons padrão e rejeita cores inválidas", () => {
  assert.deepEqual(defaultColors, ["#F5F2E9", "#FFFCF4", "#C8BA9C", "#30271C"]);
  for (const value of [null, "invalid", '["#fff"]', '["red","red","red","red"]', '{"color":"#000000"}']) assert.deepEqual(parseColors(value), defaultColors);
  assert.equal(isDark(defaultColors), false);
  assert.equal(isHex("#Ab12ef"), true);
  assert.equal(isHex("url(abc)"), false);
});
test("restaura personalização e reconhece paletas claras e escuras", () => {
  for (const palette of palettes) {
    assert.deepEqual(parseColors(JSON.stringify(palette.colors)), palette.colors);
    assert.equal(isDark(palette.colors), palette.group === "Escuras");
  }
});
