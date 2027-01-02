# When does lower precision make a dot product faster?

This experiment compares FP32 and FP64 dot products for speed and numerical error. Native C++ and WebAssembly timings are reported separately. It is a microbenchmark of one kernel. It does not measure end-to-end AI performance: a real model also moves activations between layers, runs many different kernels and usually relies on libraries tuned for the hardware.

## Short answer from these measurements

- **The plain loop is not faster in FP32.** `s += x[i] * y[i]` keeps one running sum. Each addition must wait for the one before it. On an Apple M1 this loop measured 0.93 to 0.94 ns per element in FP32 and FP64, from 16,384 to 4,194,304 elements, natively and in WebAssembly.
- **FP32 became about twice as fast once the chain was broken.** A NEON kernel with independent partial sums measured FP32 at 2.0 to 2.5 times the speed of FP64. A 128-bit register holds four FP32 lanes or two FP64 lanes. At 4,194,304 elements both formats ran at about 60 GB/s, which suggests the memory limit. At that point FP32 was faster because it moves half the bytes.
- **Error depends on the data more than on the format alone.** On well-conditioned positive data, the FP32 relative error was about 10⁻⁶. On data whose running sum grows and then cancels, the FP32 result was off by 10³ times the exact value, yet its scaled error stayed inside the worst-case bound. Storing values in FP32 and adding them in FP64 gave FP64 accuracy at the same speed as the plain loop.

## Method

| Item | Setting |
|---|---|
| Inputs | `hkl::dot::fill` in `core/numerics/dot.hpp`. It uses a 32-bit LCG with seed 20250101. Every value is a float with a full 24-bit significand. FP64 vectors contain the same values, widened exactly. The native benchmark and the Wasm module share this code. |
| Datasets | **positive**: x, y in [2⁻⁸, 1), condition number 1. **zero-sum**: the second half repeats the first with the sign of x reversed, so the exact result is 0. **cancelling**: zero-sum with every 16th mirrored y multiplied by 1 + 2⁻¹⁰, so the exact result is small but not 0. The loop first builds a large partial sum, then cancels it. |
| Variants | scalar FP32, scalar FP64, FP32 inputs with an FP64 sum, all adding in index order with one accumulator. The native benchmark also runs SIMD FP32 and SIMD FP64. |
| Sizes | Native: 1,024, 16,384, 262,144 and 4,194,304 elements. Browser: 1,024, 16,384 and 1,048,576 elements, because the module reserves static memory for 2²⁰ elements. |
| Timing | Inputs are generated, the reference is computed and output is printed outside the timed loops. Calls per batch double until a batch lasts at least 5 ms natively or 25 ms in the browser. One warm-up batch runs at that size. The native benchmark uses 15 measured batches and the browser uses 5, 9 or 15. Each batch rotates which variant runs first. The report gives the median and interquartile range (IQR) of the time per call. |
| Dead code | Natively, each result is stored in a `volatile` sink. The kernel is called through a `volatile` function pointer, and an empty `asm volatile` with a memory clobber prevents hoisting. In the browser, every result is added to a kept sum. |
| Contraction | The portable kernels use `#pragma STDC FP_CONTRACT OFF` and CMake builds them with `-ffp-contract=off`. Multiply and add therefore round separately, as in WebAssembly, which has no FMA. Native scalar and Wasm results are bit-identical, and the golden values in `tests/test_dot.cpp` and `tests/web.cjs` enforce this. |
| Reference | Each float product is exact in double. `ExactSum` adds the products exactly in a signed 640-bit fixed-point integer whose lowest bit is 2⁻³⁰⁰, then rounds once to nearest, ties to even. `tests/web.cjs` checks it against an independent BigInt sum in JavaScript. |
| Error | Absolute error is \|r − ref\|. Relative error is \|r − ref\| / \|ref\| and is **undefined when ref = 0**. Scaled error is \|r − ref\| / Σ\|xᵢyᵢ\|, which stays defined and can be compared with the bound γₙ = nu / (1 − nu) for any summation order (Higham, *Accuracy and Stability of Numerical Algorithms*, §3.1). Here u = 2⁻²⁴ for FP32 and 2⁻⁵³ for FP64. |

## Reproduce

Run these from the repository root.

```sh
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release -DCMAKE_EXPORT_COMPILE_COMMANDS=ON
cmake --build build --parallel 2
(cd build && ctest --output-on-failure)
./build/hkl_dot_bench --csv build/dot-run.csv
# Options: --quick | --sizes 1024,16384 | --batches 15 | --min-batch-ms 5
sh scripts/build-wasm.sh && node tests/web.cjs
python3 -m http.server 8080 --bind 127.0.0.1 --directory web   # then open #benchmarks
```

## Environment for the recorded runs (2 January 2027)

| | |
|---|---|
| CPU | Apple M1, reported by `machdep.cpu.brand_string` and detected as Apple Silicon (arm64) |
| OS | macOS 27.2.1 (Darwin 27.2.0, arm64) |
| Native compiler | Apple clang 21.0.0 (clang-2100.4.1.1), CMake 4.2.0, Release, `-O3 -DNDEBUG -ffp-contract=off` |
| SIMD kernel | NEON, four 128-bit accumulators with FMA (`core/numerics/dot_simd.cpp`) |
| Wasm build | Apple clang 21.0.0 `--target=wasm32 -O3`, linked with LLD 22.1.8 from the `ziglang` Python package, because macOS ships no `wasm-ld` |
| Browser | Headless Chromium 160.0.8195.19 driven by Playwright, on the same machine |

The benchmark asks macOS for a performance core (`QOS_CLASS_USER_INTERACTIVE`). macOS cannot pin a thread to a core.

## Step 1: scalar baseline and the generated assembly

The assembly below is from `clang++ -std=c++17 -O3 -S` for `hkl::dot::dot_f32` on arm64. Only the inner loop is shown.

```asm
ldp   q1, q2, [x9, #-32]      ; load 16 x values
ldp   q5, q6, [x10, #-32]     ; load 16 y values
fmul.4s v1, v1, v5            ; four multiplies at once
mov   s5, v1[3]               ; ...lanes moved out one by one
fadd  s0, s0, s1              ; then 16 additions into s0,
fadd  s0, s0, s18             ; each waiting for the previous one
fadd  s0, s0, s17
...                           ; (16 dependent fadd per 16 elements)
```

The FP64 loop has the same shape: `fmul.2d` followed by 8 dependent `fadd d0, d0, ...` for every 8 elements. The compiler may vectorize the multiplications, because each product is independent. Without permission to reorder additions, it must keep the additions in source order. **The bottleneck is the dependency chain through the accumulator.** The measured 0.94 ns per element agrees with about three cycles of add latency per element at the M1's 3.2 GHz performance-core clock. This latency is the same for FP32 and FP64, so halving the bytes changes nothing until memory becomes slower than the chain. At 4,194,304 elements the FP64 loop reads only about 17 GB/s, well below the ~60 GB/s the SIMD kernel reached, so even the largest size stays chain-bound.

## Step 2: one isolated SIMD kernel

`core/numerics/dot_simd.cpp` is native only. The Wasm build never includes it.

- **AArch64 (Apple Silicon and other Arm64):** NEON with four vector accumulators, giving 16 FP32 or 8 FP64 partial sums, and `vfmaq`. The partial sums are combined in a fixed order, and the tail uses scalar code.
- **x86-64:** AVX2 + FMA behind `__attribute__((target))`. It is chosen at run time only when `__builtin_cpu_supports` reports both. Otherwise the portable loop runs.
- **Anything else:** the portable loop.

`hkl_dot_bench` names the kernel it uses. It reports an Intel or AMD CPU from the CPU name. Under Rosetta 2 it detects `sysctl.proc_translated` and warns that the timings are not representative.

I did not write handwritten assembly. The intrinsics kernel already removes the measured bottleneck, and the generated code contains no measured problem that assembly would fix.

**Accuracy tradeoff of reordering.** The SIMD kernel adds in a different order and fuses each multiply-add into a single rounding. Its results therefore differ from the scalar loop. On positive data the shorter chains made FP32 more accurate at 16,384 elements: relative error 4.7 × 10⁻⁸ instead of 1.9 × 10⁻⁶. The result was not always better. At 4,194,304 elements SIMD FP32 was slightly worse, 9.6 × 10⁻⁷ against 7.5 × 10⁻⁷, and on cancelling data the error moved but did not shrink. Every result stayed inside γₙ·Σ\|xᵢyᵢ\|, and `tests/test_dot.cpp` checks this for every kernel, dataset and tested size.

Tests cover zero length, every length up to 150 at start offsets 0 to 3 (tails and unaligned loads) with exact integer data, odd lengths and lengths that are not multiples of the vector width. On this machine, the x86-64 build was cross-compiled and `hkl_dot_tests` passed under Rosetta 2. Rosetta reports no AVX2 here, so only the **scalar fallback** ran. **The AVX2 kernel has been compiled but not yet run on an Intel CPU.**

## Native results (Apple M1, run 2 of 2)

Timing uses the positive dataset. The time per element does not depend on the values, and no subnormal numbers occur.

| Elements | Variant | Input bytes | Median ns per call | IQR ns | ns / element | Speed vs scalar FP32 |
|---:|---|---:|---:|---:|---:|---:|
| 1,024 | scalar FP32 | 8,192 | 836.2 | 835.6–837.6 | 0.817 | 1.00× |
| | scalar FP64 | 16,384 | 852.2 | 852.1–854.9 | 0.832 | 0.98× |
| | FP32 in, FP64 sum | 8,192 | 871.2 | 870.9–872.1 | 0.851 | 0.96× |
| | SIMD FP32 | 8,192 | 61.3 | 61.2–61.4 | 0.060 | 13.65× |
| | SIMD FP64 | 16,384 | 135.0 | 134.8–135.3 | 0.132 | 6.20× |
| 16,384 | scalar FP32 | 131,072 | 15,238.8 | 15,228.6–15,245.9 | 0.930 | 1.00× |
| | scalar FP64 | 262,144 | 15,265.3 | 15,258.7–15,280.1 | 0.932 | 1.00× |
| | FP32 in, FP64 sum | 131,072 | 15,268.3 | 15,261.6–15,276.0 | 0.932 | 1.00× |
| | SIMD FP32 | 131,072 | 1,261.1 | 1,259.9–1,265.4 | 0.077 | 12.08× |
| | SIMD FP64 | 262,144 | 3,143.8 | 3,141.0–3,145.1 | 0.192 | 4.85× |
| 262,144 | scalar FP32 | 2,097,152 | 245,692.7 | 245,537.1–245,826.8 | 0.937 | 1.00× |
| | scalar FP64 | 4,194,304 | 245,744.8 | 245,609.4–246,033.2 | 0.937 | 1.00× |
| | FP32 in, FP64 sum | 2,097,152 | 245,772.1 | 245,617.8–246,134.1 | 0.938 | 1.00× |
| | SIMD FP32 | 2,097,152 | 25,002.8 | 24,969.6–25,030.5 | 0.095 | 9.83× |
| | SIMD FP64 | 4,194,304 | 50,776.0 | 50,738.0–50,830.1 | 0.194 | 4.84× |
| 4,194,304 | scalar FP32 | 33,554,432 | 3,941,166.5 | 3,934,583.5–3,945,156.2 | 0.940 | 1.00× |
| | scalar FP64 | 67,108,864 | 3,935,958.0 | 3,933,396.0–3,950,500.0 | 0.938 | 1.00× |
| | FP32 in, FP64 sum | 33,554,432 | 3,933,646.0 | 3,932,562.5–3,939,969.0 | 0.938 | 1.00× |
| | SIMD FP32 | 33,554,432 | 550,987.0 | 545,242.2–560,339.9 | 0.131 | 7.15× |
| | SIMD FP64 | 67,108,864 | 1,108,479.1 | 1,093,614.6–1,127,789.1 | 0.264 | 3.56× |

Run 1, made a few minutes earlier, agreed within 2% for every median. For example, scalar FP32 at 16,384 elements took 15,349.3 ns in run 1 and 15,238.8 ns in run 2.

SIMD FP64 ÷ SIMD FP32 time was 2.20×, 2.49×, 2.03× and 2.01× at the four sizes. Effective read bandwidth for SIMD at 4,194,304 elements was 33.5 MB / 0.551 ms ≈ 61 GB/s for FP32 and 67.1 MB / 1.108 ms ≈ 61 GB/s for FP64.

## Native accuracy (16,384 elements; the other sizes are in the benchmark output)

| Data | Variant | Result | Absolute error | Relative error | Scaled error | γₙ bound |
|---|---|---:|---:|---:|---:|---:|
| positive | exact reference | 143.6497277319703 | | | | |
| | scalar FP32 | 143.64945983886719 | 2.68e-4 | 1.87e-6 | 1.87e-6 | 9.78e-4 |
| | scalar FP64 | 143.64972773197005 | 2.56e-13 | 1.78e-15 | 1.78e-15 | 1.82e-12 |
| | FP32 in, FP64 sum | 143.64972773197005 | 2.56e-13 | 1.78e-15 | 1.78e-15 | 1.82e-12 |
| | SIMD FP32 | 143.64973449707031 | 6.77e-6 | 4.71e-8 | 4.71e-8 | 9.78e-4 |
| | SIMD FP64 | 143.64972773197036 | 5.68e-14 | 3.96e-16 | 3.96e-16 | 1.82e-12 |
| cancelling | exact reference | −4.067346774781766e-5 | | | | |
| | scalar FP32 | −0.043424241244792938 | 4.34e-2 | 1.07e+3 | 1.37e-8 | 9.78e-4 |
| | scalar FP64 | −4.0673552577058514e-5 | 8.48e-11 | 2.09e-6 | 2.67e-17 | 1.82e-12 |
| | SIMD FP32 | −0.140625 | 1.41e-1 | 3.46e+3 | 4.43e-8 | 9.78e-4 |
| | SIMD FP64 | −4.0673650801181793e-5 | 1.83e-10 | 4.50e-6 | 5.77e-17 | 1.82e-12 |
| zero-sum | exact reference | 0 | | | | |
| | scalar FP32 | −0.043422110378742218 | 4.34e-2 | undefined | 1.37e-8 | 9.78e-4 |
| | scalar FP64 | −3.9126688000656884e-11 | 3.91e-11 | undefined | 1.23e-17 | 1.82e-12 |
| | SIMD FP32 | −0.140625 | 1.41e-1 | undefined | 4.43e-8 | 9.78e-4 |

FP32 inputs with an FP64 sum give exactly the scalar FP64 result, because the products are exact in both cases and the additions are the same.

## WebAssembly results (headless Chromium 160, same M1, 9 batches)

| Elements | Variant | Input bytes | Median µs per call | IQR µs | ns / element | ÷ FP32 |
|---:|---|---:|---:|---:|---:|---:|
| 1,024 | FP32 | 8,192 | 0.93 | 0.93–0.93 | 0.909 | 1.00× |
| | FP64 | 16,384 | 0.93 | 0.93–0.93 | 0.909 | 1.00× |
| | FP32 in, FP64 sum | 8,192 | 0.94 | 0.94–0.95 | 0.921 | 1.01× |
| 16,384 | FP32 | 131,072 | 15.33 | 15.33–15.38 | 0.936 | 1.00× |
| | FP64 | 262,144 | 15.43 | 15.38–15.43 | 0.942 | 1.01× |
| | FP32 in, FP64 sum | 131,072 | 15.38 | 15.38–15.38 | 0.939 | 1.00× |
| 1,048,576 | FP32 | 8,388,608 | 987.50 | 984.38–993.75 | 0.942 | 1.00× |
| | FP64 | 16,777,216 | 996.88 | 996.88–1003.12 | 0.951 | 1.01× |
| | FP32 in, FP64 sum | 8,388,608 | 987.50 | 987.50–993.75 | 0.942 | 1.00× |

The Wasm loop runs at the native scalar speed and shows the same chain limit. Its FP32, FP64 and reference values match the native values bit for bit. The browser timer is coarse: at 1,048,576 elements the values fall on steps of about 3 µs, because a 25 ms batch holds 32 calls and the timer has a resolution near 0.1 ms. A whole run took about 3.4 seconds.

## Lesson, challenge and network lab

- Lesson 15, "When is lower precision faster?" (`id: precision-experiment`), is appended after the existing 14. Progress is stored by position, and `tests/web.cjs` pins every id to its index. Earlier progress therefore keeps its meaning.
- The lesson runs in this order: worked accuracy example (2²⁴ + 1 − 2²⁴ in FP32), worked timing example, stored prediction, measurement in the browser, and interpretation questions with feedback. Challenge 15 applies the relative-error rule with a zero-reference fallback.
- The neural-network playground now shows a worked forward pass at the probe point, checked against the engine. It also compares a backpropagation gradient with a central difference of the training loss, (L(w+ε) − L(w−ε)) / 2ε with ε = 10⁻⁵, for a selectable weight. Training loss (96 points) and held-out loss and accuracy (24 points) are shown and plotted separately.

## Open questions

1. **AVX2 on real Intel hardware.** The x86-64 kernel compiles, but these runs did not execute it, because Rosetta reported no AVX2. It needs a run and the test suite on an Intel or AMD machine, and on Linux with GCC.
2. **More accumulators.** SIMD FP32 at 16,384 elements ran at 0.077 ns per element. That equals 16 partial sums per four-cycle FMA latency at 3.2 GHz, so this kernel probably still waits on its FMA chains. Eight accumulators might be faster. This is not yet measured.
3. **Why 1,024 elements runs faster per element** (0.82 ns against 0.94 ns) in the native scalar loop. The effect is not explained yet.
4. **A portable multi-accumulator loop** (plain C++ with eight partial sums) would separate two causes: breaking the chain, and using vector instructions. It could also run in WebAssembly, and Wasm SIMD128 is a related experiment.
5. **Cold caches and other CPUs.** Every batch repeats the same vectors, so small sizes stay in cache. Results on the M1 efficiency cores, on other Apple chips and on x86 are still unmeasured.
