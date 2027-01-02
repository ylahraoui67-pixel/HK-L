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
// Progress is stored by position: pin every lesson id to its index. Append new lessons only.
assert.deepEqual(Array.from(course, lesson => lesson.id), [
  'functions', 'arrays-pointers', 'bubble-sort', 'binary-search', 'dot-products', 'matrices',
  'gradients', 'linear-regression', 'logistic', 'knn', 'activations', 'backprop', 'deep-layers',
  'precision-timing', 'precision-experiment'
]);
assert.equal(course.length, 15);
const experiment = course.find(lesson => lesson.predict);
assert.ok(experiment.worked && experiment.predict.options.length >= 3 && experiment.lab === 'benchmarks');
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

// Precision experiment: check the Wasm kernels and exact reference with independent JavaScript.
// The first inputs must match the native generator (printed by hkl_dot_tests).
lab.prepare(0, 4);
for (const [v, i, expected] of [[0, 0, 0.711860061], [1, 0, 0.0154679641], [0, 1, 0.0573103987], [1, 1, 0.195525199]])
  assert.ok(Math.abs(lab.input(v, i) - expected) < 1e-9);
const exactDot = (x, y) => {
  // Each float product is exact in double and a multiple of 2^-298, so scale to integers.
  let sum = 0n;
  const scale = 2 ** 300;
  for (let i = 0; i < x.length; ++i) {
    const p = x[i] * y[i];
    sum += BigInt(p * 2 ** 150) * (2n ** 150n);   // p * 2^300 in two exact steps
  }
  // Round once: BigInt to Number rounds to nearest, then divide by a power of two exactly.
  return Number(sum) / 2 ** 150 / 2 ** 150;
};
for (const n of [0, 1, 7, 1000, 4099, 65536]) {
  for (const dataset of [0, 1, 2]) {
    assert.equal(lab.prepare(dataset, n), n || (1 << 20));
    if (!n) continue;
    const x = [], y = [];
    for (let i = 0; i < n; ++i) { x.push(lab.input(0, i)); y.push(lab.input(1, i)); }
    let f32 = 0, f64 = 0;
    for (let i = 0; i < n; ++i) { f32 = Math.fround(f32 + Math.fround(x[i] * y[i])); f64 += x[i] * y[i]; }
    assert.equal(lab.kernel(0, n), f32, 'FP32 adds in index order with two roundings');
    assert.equal(lab.kernel(1, n), f64);
    assert.equal(lab.kernel(2, n), f64, 'float products are exact in double');
    assert.equal(lab.reference(n), exactDot(x, y));
    if (dataset === 2) assert.equal(lab.reference(n), 0);
    if (dataset === 1 && n > 1) assert.ok(lab.reference(n) !== 0);
  }
}
// Golden values shared with tests/test_dot.cpp: native and Wasm give bit-identical results.
lab.prepare(0, 16384);
assert.equal(lab.kernel(0, 16384), 143.64945983886719);
assert.equal(lab.kernel(1, 16384), 143.64972773197005);
assert.equal(lab.reference(16384), 143.6497277319703);
lab.prepare(1, 16384);
assert.equal(lab.kernel(0, 16384), -0.043424241244792938);
assert.equal(lab.kernel(1, 16384), -4.0673552577058514e-05);
assert.equal(lab.reference(16384), -4.067346774781766e-05);
assert.ok(Number.isNaN(lab.kernel(0, 16385)));
console.log('Wasm dot kernels match JavaScript; exact reference matches BigInt');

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
  if (mode !== 2) {
    // Backpropagation against a central difference of the training loss for every weight.
    const layers = mode === 0 ? [[1, 6, 2], [2, 4, 6], [3, 1, 4]] : [[1, 1, mode === 3 ? 1 : 2]];
    for (const [l, units, inputs] of layers)
      for (let j = 0; j < units; ++j)
        for (let i = 0; i <= inputs; ++i) {
          const w = lab.weight(l, j, i), eps = 1e-5;
          lab.set_weight(l, j, i, w + eps); const plus = lab.loss();
          lab.set_weight(l, j, i, w - eps); const minus = lab.loss();
          lab.set_weight(l, j, i, w);
          const numeric = (plus - minus) / (2 * eps), analytic = lab.gradient(l, j, i);
          assert.ok(Math.abs(numeric - analytic) <= 1e-7 * Math.max(1, Math.abs(analytic)), [mode, l, j, i, numeric, analytic].join());
        }
  }
  assert.ok(error / holdout.length < .15);
}
