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

## Next experiments

- [ ] Broaden the exercises with multi-function C and C++ assignments and local test harnesses.
- [ ] Add browser regression tests for keyboard navigation, mobile layout and progress restoration.
- [ ] Compare a portable scalar baseline with an optional native SIMD implementation. Publish the data size, compiler flags, target hardware, accuracy, and run-to-run variation.
- [ ] Explore optional accounts and private progress sync while retaining guest access. Design and test isolation before accepting executable submissions.

See [the README](../README.md) for the current build and measurement procedure.
