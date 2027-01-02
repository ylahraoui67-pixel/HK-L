// Dot-product precision experiment shared by the native benchmark and the WebAssembly lab.
// Freestanding on purpose: no standard headers, so core/lab.cpp can include it with -nostdlib.
#pragma once

// Keep a*b + s as two roundings in the portable kernels, matching WebAssembly, which has no FMA.
#if defined(__clang__)
#pragma STDC FP_CONTRACT OFF
#endif

namespace hkl {
namespace dot {

using index_t = decltype(sizeof 0);
using u32 = unsigned int;
using u64 = unsigned long long;
using i64 = long long;

enum Dataset { Positive = 0, Cancelling = 1, ZeroSum = 2 };
constexpr int dataset_count = 3;
inline const char *dataset_name(int d) {
    return d == Positive ? "positive" : d == Cancelling ? "cancelling" : d == ZeroSum ? "zero-sum" : "unknown";
}

// 32-bit linear congruential generator. The same seed gives the same inputs on every platform.
struct Lcg {
    u32 state;
    u32 next() { state = 1664525u * state + 1013904223u; return state; }
};
constexpr u32 default_seed = 20250101u;

// Multiply by 2^e exactly (no rounding while the result stays normal).
inline float scale2(float v, int e) {
    while (e > 0) { v *= 2.0f; --e; }
    while (e < 0) { v *= 0.5f; ++e; }
    return v;
}
// A float with a full 24-bit significand and magnitude in [2^lo, 2^hi).
inline float random_magnitude(Lcg &g, int lo, int hi) {
    const u32 bits = g.next() >> 8;                               // 24 random bits
    const float m = float(bits | 0x800000u) / 16777216.0f;        // [0.5, 1), exact
    const int e = lo + 1 + int(g.next() % u32(hi - lo));          // m * 2^e in [2^(e-1), 2^e)
    return scale2(m, e);
}

// Fill x and y with n values. Positive: all terms in [2^-8, 1), well conditioned.
// ZeroSum: the second half mirrors the first with the opposite sign, so the exact result is 0.
// Cancelling: ZeroSum with every 16th mirrored y nudged, so the exact result is small but not 0.
// The sequential loop adds the first half, reaching a large partial sum, then cancels it.
inline void fill(int dataset, float *x, float *y, index_t n, u32 seed = default_seed) {
    Lcg g{seed};
    if (dataset == Positive) {
        for (index_t i = 0; i < n; ++i) {
            x[i] = random_magnitude(g, -8, 0);
            y[i] = random_magnitude(g, -8, 0);
        }
        return;
    }
    const index_t half = n / 2;
    for (index_t i = 0; i < half; ++i) {
        const float sign = (g.next() & 0x10000u) ? -1.0f : 1.0f;
        x[i] = sign * random_magnitude(g, -8, 8);
        y[i] = random_magnitude(g, -8, 8);
        x[n - 1 - i] = -x[i];
        y[n - 1 - i] = (dataset == Cancelling && i % 16 == 0) ? y[i] * (1.0f + 1.0f / 1024.0f) : y[i];
    }
    if (n % 2) { x[half] = 0.0f; y[half] = 1.0f; }
}

// Portable kernels. Each adds the terms in index order with one accumulator.
inline float dot_f32(const float *x, const float *y, index_t n) {
    float s = 0.0f;
    for (index_t i = 0; i < n; ++i) s += x[i] * y[i];
    return s;
}
inline double dot_f64(const double *x, const double *y, index_t n) {
    double s = 0.0;
    for (index_t i = 0; i < n; ++i) s += x[i] * y[i];
    return s;
}
// FP32 storage, FP64 arithmetic. A product of two floats is exact in double.
inline double dot_mixed(const float *x, const float *y, index_t n) {
    double s = 0.0;
    for (index_t i = 0; i < n; ++i) s += double(x[i]) * double(y[i]);
    return s;
}

// Exact reference for float inputs.
// Every float*float product is exact in double (48 significant bits). The products are added
// exactly in a signed fixed-point integer whose lowest bit is 2^-300, which covers every finite
// float product (the smallest is 2^-298). The exact sum is rounded once, to nearest, at the end.
class ExactSum {
    static constexpr int limbs = 20;   // 640 bits: 2^-300 up to beyond 2^288 (2^32 terms below 2^256)
    static constexpr int low = 300;
    i64 limb[limbs] = {};
    u32 pending = 0;
    void normalize() {
        for (int k = 0; k < limbs - 1; ++k) {
            const i64 carry = limb[k] >> 32;   // arithmetic shift keeps the sign
            limb[k] -= carry * (i64(1) << 32);
            limb[k + 1] += carry;
        }
        pending = 0;
    }
public:
    void add(double p) {
        if (p == 0.0) return;
        u64 bits;
        __builtin_memcpy(&bits, &p, sizeof bits);
        const bool negative = bits >> 63;
        const int biased = int((bits >> 52) & 0x7ff);
        u64 mant = bits & ((u64(1) << 52) - 1);
        int e = biased - 1075;                       // value = mant * 2^e
        if (biased) mant |= u64(1) << 52; else e = -1074;
        const int offset = e + low;                  // >= 0 for products of floats
        const int k = offset / 32, shift = offset % 32;
        // mant < 2^53, so mant << shift spans at most three 32-bit limbs.
        const u64 lo = (mant << shift) & 0xffffffffu;
        const u64 mid = (shift ? (mant >> (32 - shift)) : (mant >> 32)) & 0xffffffffu;
        const u64 hi = shift ? (mant >> (64 - shift)) : 0;
        const i64 s = negative ? -1 : 1;
        limb[k] += s * i64(lo);
        if (k + 1 < limbs) limb[k + 1] += s * i64(mid);
        if (k + 2 < limbs) limb[k + 2] += s * i64(hi);
        if (++pending == (1u << 28)) normalize();
    }
    bool is_zero() {
        normalize();
        for (int k = 0; k < limbs; ++k) if (limb[k]) return false;
        return true;
    }
    double value() {
        normalize();
        i64 v[limbs];
        for (int k = 0; k < limbs; ++k) v[k] = limb[k];
        bool negative = v[limbs - 1] < 0;
        if (negative) {                              // negate the two's-complement number
            i64 carry = 1;
            for (int k = 0; k < limbs; ++k) {
                i64 t = ((~v[k]) & 0xffffffff) + carry;
                carry = t >> 32;
                v[k] = t & 0xffffffff;
            }
        }
        int h = limbs - 1;
        while (h >= 0 && v[h] == 0) --h;
        if (h < 0) return 0.0;
        const u64 top = u64(v[h]);
        const u64 a = h >= 1 ? u64(v[h - 1]) : 0, b = h >= 2 ? u64(v[h - 2]) : 0;
        const int lz = __builtin_clzll(top) - 32;    // leading zeros within the 32-bit limb
        // Take the highest 64 bits, then fold every lower bit into a sticky bit for rounding.
        u64 window = (top << (32 + lz)) | (a << lz) | (lz ? (b >> (32 - lz)) : 0);
        bool sticky = lz && (b & ((u64(1) << (32 - lz)) - 1));
        for (int k = h - 3; k >= 0 && !sticky; --k) sticky = v[k] != 0;
        if (sticky) window |= 1;
        // Bit 63 of window has weight 2^(32h + 31 - lz - low).
        const int exponent = 32 * h + 31 - lz - low - 63;
        u64 pbits = u64(exponent + 1023) << 52;
        double power;
        __builtin_memcpy(&power, &pbits, sizeof power);
        const double r = double(window) * power;      // one rounding, in the conversion
        return negative ? -r : r;
    }
};

inline double reference(const float *x, const float *y, index_t n) {
    ExactSum sum;
    for (index_t i = 0; i < n; ++i) sum.add(double(x[i]) * double(y[i]));
    return sum.value();
}
// Sum of |x_i y_i|: the scale in the standard bound |error| <= gamma_n * sum |x_i y_i|.
inline double magnitude(const float *x, const float *y, index_t n) {
    double s = 0.0;
    for (index_t i = 0; i < n; ++i) {
        const double p = double(x[i]) * double(y[i]);
        s += p < 0 ? -p : p;
    }
    return s;
}

// Relative error is |r - ref| / |ref| and is undefined when ref == 0.
// Scaled error divides by sum |x_i y_i| instead; it stays defined for cancelling inputs
// and is directly comparable with the bound n * u for sequential summation.
struct Error {
    double absolute;
    double relative;          // NaN when the reference is 0
    double scaled;            // 0 when every term is 0
    bool relative_defined;
};
inline Error measure(double result, double ref, double scale) {
    double d = result - ref;
    if (d < 0) d = -d;
    const double a = ref < 0 ? -ref : ref;
    Error e{d, __builtin_nan(""), scale > 0 ? d / scale : 0.0, ref != 0.0};
    if (e.relative_defined) e.relative = d / a;
    return e;
}
// Unit roundoff u: FP32 2^-24, FP64 2^-53.
constexpr double unit_roundoff_f32 = 1.0 / 16777216.0;
constexpr double unit_roundoff_f64 = 1.0 / 9007199254740992.0;

}  // namespace dot
}  // namespace hkl
