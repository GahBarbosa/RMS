import test from 'node:test';
import assert from 'node:assert/strict';
import { constrainPanelSize, placeSizedPanels } from './workspace-geometry.ts';
const options = () => ({ width: 1000, columns: 3, independent: true, formats: {}, dimensions: {}, defaults: {}, legacy: {} });
test('altura pode crescer além da antiga célula e largura pode ocupar outras colunas', () => {
  const result = placeSizedPanels(['a', 'b'], { ...options(), dimensions: { a: { width: 650, height: 5000 } } });
  assert.equal(result[0].height, 5000);
  assert.equal(result[0].width, 650);
  assert.equal(result[0].columns, 2);
  assert.equal(result[1].column, 3);
});
test('reorganiza sem sobreposição e preserva ordem de leitura', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
  const result = placeSizedPanels(ids, { ...options(), dimensions: { a: { width: 650, height: 900 }, b: { width: 200, height: 450 }, c: { width: 850, height: 180 }, d: { width: 250, height: 700 } } });
  assert.deepEqual(result.map(({ id }) => id), ids);
  for (let i = 0; i < result.length; i++) {
    if (i) assert.ok(result[i].row > result[i - 1].row || result[i].row === result[i - 1].row && result[i].column > result[i - 1].column);
    for (let j = i + 1; j < result.length; j++) {
      const a = result[i], b = result[j];
      const intersects = a.column < b.column + b.columns && b.column < a.column + a.columns && a.row < b.row + b.rows && b.row < a.row + a.rows;
      assert.equal(intersects, false);
    }
  }
});
test('leitura de percentuais antigos preserva a altura e largura anteriores', () => {
  const [panel] = placeSizedPanels(['a'], { ...options(), legacy: { 'independent:3:width:a': { a: 75 }, 'independent:3:height:a': { 'a-content': 80 } } });
  assert.equal(panel.height, 256);
  assert.equal(panel.width, 242);
});
test('formatos continuam ocupando mais colunas e linhas com margem visual', () => {
  const [panel] = placeSizedPanels(['a'], { ...options(), formats: { a: { columns: 2, rows: 2 } }, defaults: { a: { width: 440, height: 460 } } });
  assert.equal(panel.columns, 2);
  assert.equal(panel.height, 936);
});
test('tela menor adapta visualmente sem reescrever as dimensões salvas', () => {
  const dimensions = { a: { width: 900, height: 1200 } };
  const [panel] = placeSizedPanels(['a'], { ...options(), width: 350, columns: 1, dimensions });
  assert.equal(panel.width, 350);
  assert.equal(panel.height, 1200);
  assert.deepEqual(dimensions.a, { width: 900, height: 1200 });
});
test('modo uniforme ignora dimensões individuais e as mantém guardadas', () => {
  const dimensions = { a: { width: 900, height: 1200 } };
  const result = placeSizedPanels(['a', 'b'], { ...options(), independent: false, dimensions });
  assert.equal(result[0].height, result[1].height);
  assert.equal(result[0].columns, 1);
  assert.deepEqual(dimensions.a, { width: 900, height: 1200 });
});
test('aplica apenas limites mínimos e a largura útil, sem teto de altura', () => {
  assert.deepEqual(constrainPanelSize({ width: 1500, height: 10000 }, 1000), { width: 1000, height: 10000 });
  assert.deepEqual(constrainPanelSize({ width: -1, height: -1 }, 350), { width: 180, height: 180 });
});
test('redimensionamento uniforme amplia todas as janelas e permite ocupar mais colunas', () => {
  const dimensions = { a: { width: 300, height: 900 } };
  const result = placeSizedPanels(['a', 'b'], { ...options(), independent: false, uniformSize: { width: 650, height: 1500 }, dimensions });
  assert.ok(result.every(({ width, height, columns }) => width === 650 && height === 1500 && columns === 2));
  assert.deepEqual(dimensions.a, { width: 300, height: 900 });
});

test('três colunas fixas: 2:1 e 1:1, depois três 1:1 alinhadas', () => {
  const base = options();
  const result = placeSizedPanels(['a', 'b', 'c', 'd', 'e'], { ...base, formats: { a: { columns: 2, rows: 1 } }, defaults: { a: { width: 400, height: 400 }, b: { width: 300, height: 380 }, c: { width: 300, height: 460 }, d: { width: 300, height: 380 }, e: { width: 300, height: 420 } } });
  assert.deepEqual(result.map((p) => p.column), [1, 3, 1, 2, 3]);
  assert.deepEqual(result.map((p) => p.columns), [2, 1, 1, 1, 1]);
  assert.equal(result[0].row, result[1].row);
  assert.equal(result[2].row, result[3].row); assert.equal(result[3].row, result[4].row);
  assert.ok(result[2].row > result[0].row + result[0].rows);
  assert.ok(Math.abs(result[0].width - (result[1].width * 2 + 16)) <= 1);
  assert.equal(base.columns, 3);
});
test('3:1 ocupa a primeira linha sem alterar as três colunas da seguinte', () => {
  const result = placeSizedPanels(['a', 'b', 'c', 'd'], { ...options(), formats: { a: { columns: 3, rows: 1 } } });
  assert.equal(result[0].columns, 3); assert.equal(result[0].width, 1000);
  assert.deepEqual(result.slice(1).map((p) => p.column), [1, 2, 3]);
  assert.ok(result.slice(1).every((p) => p.row === result[1].row && p.columns === 1));
});
test('2:2 reserva duas linhas e mantém a terceira coluna disponível em ambas', () => {
  const result = placeSizedPanels(['a', 'b', 'c', 'd', 'e', 'f'], { ...options(), formats: { a: { columns: 2, rows: 2 } } });
  assert.deepEqual(result.map((p) => p.column), [1, 3, 3, 1, 2, 3]);
  assert.equal(result[0].row, result[1].row);
  assert.ok(result[2].row < result[0].row + result[0].rows);
  assert.ok(result[3].row > result[0].row + result[0].rows);
  assert.equal(result[3].row, result[4].row); assert.equal(result[4].row, result[5].row);
});
