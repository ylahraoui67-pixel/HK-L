'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const ctx = vm.createContext({});
const web = file => fs.readFileSync(path.join(__dirname, '..', 'web', file), 'utf8');
for (const file of ['engine.js', 'data.js', 'exercise.js', 'course.js']) {
  assert.ok(web('index.html').includes('src="' + file + '"'));
  vm.runInContext(web(file), ctx, { filename: file });
}
const { course, evaluate, HKL_WASM, splitSamples } = vm.runInContext(
  '({course, evaluate, HKL_WASM, splitSamples})', ctx
);
const binary = new WebAssembly.Module(Buffer.from(HKL_WASM, 'base64'));
const lab = new WebAssembly.Instance(binary, { math: Math }).exports;

let checks = 0;
assert.equal(course.length, 14);
for (const [index, lesson] of course.entries()) {
  const args = lesson.args.split(',');
  assert.ok(lesson.ar && lesson.intro && lesson.example && lesson.tests.length >= 4);
  assert.match(lesson.lab, /^(playground(\/[0-3])?|visualizer(\/[0-4])?|benchmarks)$/);
  for (const row of lesson.tests) {
    assert.equal(row.length, args.length + 1);
    const vars = Object.fromEntries(args.map((key, i) => [key, row[i]]));
    const actual = evaluate(lesson.answer, vars, index < 4);
    assert.ok(Math.abs(actual - row.at(-1)) < 1e-7, lesson.name);
    ++checks;
  }
}
assert.equal(evaluate('-5 / 2', {}, true), -2);
assert.equal(evaluate('x != 0 ? 1 / x : 0', {x: 0}, false), 0);
assert.equal(evaluate('x ? 1 : 1 / 0', {x: 1}, false), 1);
assert.equal(evaluate('1 + 2 * 3 == 7 ? 4 : 0', {}, true), 4);
for (const bad of ['', 'x / 0', '2.5', 'foo', 'x()', '(x', 'x;', 'x=2', 'x ? 1', 'x'.repeat(181)]) {
  assert.throws(() => evaluate(bad, {x: 2}, true), undefined, bad);
}
console.log(course.length, 'lessons and', checks, 'reference answers checked');

for (let algorithm = 0; algorithm < 3; ++algorithm) {
  const values = [5, -1, 2, 2, 0];
  values.forEach((value, i) => lab.item(i, value));
  const end = lab.trace(algorithm, values.length, 0) - 1;
  assert.equal(lab.frame(end, -3), 5);
  assert.deepEqual(values.map((_, i) => lab.frame(end, i)), [-1, 0, 2, 2, 5]);
}
for (const algorithm of [3, 4]) {
  assert.equal(lab.frame(lab.trace(algorithm, 5, 0) - 1, -2), 1);
  assert.equal(lab.frame(lab.trace(algorithm, 5, 9) - 1, -3), 4);
}
assert.equal(lab.transform(1,2,3,4,2,3,0), 8);
assert.equal(lab.transform(1,2,3,4,2,3,1), 18);
lab.prepare();
for (const n of [1024, 8192, 32768, 65536]) {
  const a = lab.benchmark(32, n), b = lab.benchmark(64, n);
  assert.ok(b > 0 && Math.abs(a-b)/b < 0.0001);
}

for (const [mode, dataset] of [[0,0], [0,1], [1,2], [2,0], [3,0]]) {
  const {points, holdout} = splitSamples(mode, dataset);
  assert.equal(points.length, 96);
  assert.equal(holdout.length, 24);
  assert.equal(new Set([...points, ...holdout].map(p => p.join(','))).size, 120);
  assert.equal(lab.reset(mode, 6, 4, 0, 3, 42), 1);
  for (const point of points) {
    if (mode !== 3 && dataset === 0)
      assert.equal(point[2], Number((point[0] > 0) !== (point[1] > 0)));
    assert.equal(lab.add(...point), 1);
  }
  const initial = lab.loss();
  if (mode !== 2) {
    for (let epoch = 0; epoch < 500; ++epoch) lab.train(0.2);
    assert.ok(lab.loss() < initial);
  }
  let error = 0;
  for (const [x, y, label] of holdout) {
    const result = lab.predict(x, y);
    assert.ok(Number.isFinite(result));
    error += mode === 3 ? Math.abs(result-label) : Number(Number(result >= .5) !== label);
  }
  console.log({mode, dataset, initial, loss: lab.loss(), testError: error / holdout.length});
  assert.ok(error / holdout.length < .15);
}
