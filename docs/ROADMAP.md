# HK-L roadmap

## Foundation

PR #6 introduced the native C++17 Bubble Sort exercise and a GitHub Actions checkout that verifies the event revision. The example reports four swaps.

## Interactive MVP

- [x] Three sorting and two search traces with playback controls
- [x] Fourteen lessons with explanations in English and Darija, practice expressions and local progress
- [x] C++17 compiled to WebAssembly and tested in both native and browser-module builds
- [x] Matrix by vector example, linear regression, logistic regression and k-nearest neighbors
- [x] Dense networks, full-batch backpropagation, numerical gradient checks and held-out evaluation
- [x] FP32 and FP64 dot products with warm-up, alternating order and median timing

## Precision experiment

- [x] Native benchmark with shared deterministic inputs, warm-up, rotating batches, median and IQR, platform report
- [x] Exact reference, relative error with a zero-reference rule, scaled error against the γₙ bound
- [x] NEON kernel with scalar fallback; AVX2 kernel selected at run time on x86-64 (not yet run on Intel hardware)
- [x] Lesson 15 with prediction and interpretation, challenge 15, forward pass and gradient check in the network lab
- [ ] Run the AVX2 path and the test suite on Intel or AMD, and with GCC on Linux
- [ ] Measure eight accumulators and a portable multi-accumulator loop, including Wasm SIMD128

## Next experiments

- [ ] Broaden the exercises with multi-function C and C++ assignments and local test harnesses.
- [ ] Add browser regression tests for keyboard navigation, mobile layout and progress restoration.
- [ ] Explore optional accounts and private progress sync while retaining guest access. Design and test isolation before accepting executable submissions.

See [the README](../README.md) for the current build and measurement procedure.
