// Native-only SIMD dot products. Never included by the WebAssembly build.
#pragma once
#include <cstddef>

namespace hkl {
namespace simd {

// Which kernel this process will use, for example "NEON (AArch64)" or "scalar fallback".
const char *kernel_name();
// True when a vector kernel runs; false when the calls fall back to the portable scalar loop.
bool vectorized();

// Eight independent partial sums with fused multiply-add, then a fixed reduction order.
// This reorders the additions, so results differ from the sequential loop (see docs).
// Any length and alignment is accepted; the tail uses scalar code.
float dot_f32(const float *x, const float *y, std::size_t n);
double dot_f64(const double *x, const double *y, std::size_t n);

}  // namespace simd
}  // namespace hkl
