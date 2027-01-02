// Correctness of the dot-product experiment: exact reference, portable kernels, SIMD tails,
// unaligned inputs, zero length and the relative-error rule for a zero reference.
#include "numerics/dot.hpp"
#include "numerics/dot_simd.hpp"

#include <cmath>
#include <cstdio>
#include <vector>

#define CHECK(condition) do { if (!(condition)) { std::fprintf(stderr, "Failed line %d: %s\n", __LINE__, #condition); return 1; } } while (false)
using namespace hkl;

int main() {
    // Worked example from the lesson: 2^24 + 1 - 2^24 = 1, but FP32 loses the 1.
    {
        const float x[] = {16777216.0f, 1.0f, -16777216.0f}, y[] = {1.0f, 1.0f, 1.0f};
        const double dx[] = {16777216.0, 1.0, -16777216.0}, dy[] = {1.0, 1.0, 1.0};
        CHECK(dot::dot_f32(x, y, 3) == 0.0f);
        CHECK(dot::dot_f64(dx, dy, 3) == 1.0);
        CHECK(dot::dot_mixed(x, y, 3) == 1.0);
        CHECK(dot::reference(x, y, 3) == 1.0);
        const auto e = dot::measure(0.0, 1.0, dot::magnitude(x, y, 3));
        CHECK(e.relative_defined && e.relative == 1.0);
    }
    // Zero length.
    CHECK(dot::dot_f32(nullptr, nullptr, 0) == 0.0f && dot::dot_f64(nullptr, nullptr, 0) == 0.0);
    CHECK(simd::dot_f32(nullptr, nullptr, 0) == 0.0f && simd::dot_f64(nullptr, nullptr, 0) == 0.0);
    CHECK(dot::reference(nullptr, nullptr, 0) == 0.0 && dot::magnitude(nullptr, nullptr, 0) == 0.0);
    // A zero reference leaves relative error undefined; the scaled error stays defined.
    {
        const auto e = dot::measure(1e-3, 0.0, 10.0);
        CHECK(!e.relative_defined && std::isnan(e.relative) && e.absolute == 1e-3 && e.scaled == 1e-4);
        const auto z = dot::measure(0.0, 0.0, 0.0);
        CHECK(!z.relative_defined && z.scaled == 0.0);
    }
    // The exact reference against long hand sums and extreme exponents.
    {
        const float x[] = {1e30f, 3.0f, -1e30f, 1.0e-30f}, y[] = {1e8f, 0.5f, 1e8f, 1.0e-10f};
        // 1e30*1e8 cancels exactly; the rest is 1.5 + 1e-40 (rounded away in double).
        CHECK(dot::reference(x, y, 4) == 1.5);
        const float t[] = {1.4e-45f, 1.4e-45f}, u[] = {1.0f, -1.0f};   // smallest subnormal
        CHECK(dot::reference(t, u, 2) == 0.0);
        const float big[] = {3.0e38f, 3.0e38f}, one[] = {3.0e38f, -3.0e38f};
        CHECK(dot::reference(big, one, 2) == 0.0);
        const float a[] = {0.1f, 0.2f, 0.3f}, b[] = {0.7f, 0.11f, 0.13f};
        const double expected = double(0.1f) * 0.7f + double(0.2f) * 0.11f + double(0.3f) * 0.13f;
        CHECK(std::fabs(dot::reference(a, b, 3) - expected) <= 1e-17);
        // Round to nearest, ties to even: 1 + 2^-53 is a tie and rounds to 1; 1 + 3*2^-54 rounds up.
        const float h[] = {1.0f, 0x1p-27f}, k[] = {1.0f, 0x1p-26f};
        CHECK(dot::reference(h, k, 2) == 1.0);
        const float h2[] = {1.0f, 0x1p-27f, 0x1p-27f}, k2[] = {1.0f, 0x1p-26f, 0x1p-27f};
        CHECK(dot::reference(h2, k2, 3) == 1.0 + 0x1p-52);
        const float neg[] = {-2.0f, 0.5f}, pos[] = {3.0f, 1.0f};
        CHECK(dot::reference(neg, pos, 2) == -5.5);
    }
    // Datasets: deterministic, zero-sum gives exactly 0, cancelling is small but non-zero.
    for (std::size_t n : {0u, 1u, 2u, 3u, 17u, 1000u, 4099u, 65536u}) {
        std::vector<float> x(n), y(n), x2(n), y2(n);
        for (int d = 0; d < dot::dataset_count; ++d) {
            dot::fill(d, x.data(), y.data(), n);
            dot::fill(d, x2.data(), y2.data(), n);
            CHECK(x == x2 && y == y2);
            const double ref = dot::reference(x.data(), y.data(), n);
            if (d == dot::ZeroSum) CHECK(ref == 0.0);
            if (d == dot::Cancelling && n >= 2) CHECK(ref != 0.0 && std::fabs(ref) < 1e-2 * dot::magnitude(x.data(), y.data(), n));
            if (d == dot::Positive && n) CHECK(ref > 0.0);
            for (std::size_t i = 0; i < n; ++i) CHECK(x[i] == 0.0f || (std::fabs(x[i]) >= 0x1p-8f && std::fabs(x[i]) < 256.0f));
        }
    }
    {
        std::vector<float> x(4), y(4);
        dot::fill(dot::Positive, x.data(), y.data(), 4);
        std::printf("first positive inputs: %.9g %.9g %.9g %.9g\n", x[0], y[0], x[1], y[1]);
    }
    // Golden values shared with tests/web.cjs: the Wasm module must reproduce them bit for bit.
    {
        std::vector<float> x(16384), y(16384);
        std::vector<double> dx, dy;
        dot::fill(dot::Positive, x.data(), y.data(), 16384);
        dx.assign(x.begin(), x.end()); dy.assign(y.begin(), y.end());
        CHECK(double(dot::dot_f32(x.data(), y.data(), 16384)) == 143.64945983886719);
        CHECK(dot::dot_f64(dx.data(), dy.data(), 16384) == 143.64972773197005);
        CHECK(dot::reference(x.data(), y.data(), 16384) == 143.6497277319703);
        dot::fill(dot::Cancelling, x.data(), y.data(), 16384);
        dx.assign(x.begin(), x.end()); dy.assign(y.begin(), y.end());
        CHECK(double(dot::dot_f32(x.data(), y.data(), 16384)) == -0.043424241244792938);
        CHECK(dot::dot_f64(dx.data(), dy.data(), 16384) == -4.0673552577058514e-05);
        CHECK(dot::reference(x.data(), y.data(), 16384) == -4.067346774781766e-05);
    }
    // SIMD tails and unaligned starts with integers: every partial sum is exact in both formats,
    // so any order must give the exact answer.
    {
        std::vector<float> fx(200), fy(200);
        std::vector<double> dx(200), dy(200);
        for (int i = 0; i < 200; ++i) {
            fx[i] = float((i * 7) % 13) - 6.0f; fy[i] = float((i * 5) % 11) - 5.0f;
            dx[i] = fx[i]; dy[i] = fy[i];
        }
        for (std::size_t offset = 0; offset < 4; ++offset)
            for (std::size_t n = 0; n + offset <= 150; ++n) {
                double exact = 0;
                for (std::size_t i = 0; i < n; ++i) exact += dx[offset + i] * dy[offset + i];
                CHECK(simd::dot_f32(fx.data() + offset, fy.data() + offset, n) == float(exact));
                CHECK(simd::dot_f64(dx.data() + offset, dy.data() + offset, n) == exact);
                CHECK(dot::dot_f32(fx.data() + offset, fy.data() + offset, n) == float(exact));
                CHECK(dot::reference(fx.data() + offset, fy.data() + offset, n) == exact);
            }
    }
    // Every kernel stays inside gamma_n * sum |x_i y_i| on every dataset and size, including tails.
    for (std::size_t n : {1u, 5u, 31u, 33u, 1000u, 4099u, 65537u}) {
        std::vector<float> x(n + 1), y(n + 1);
        for (int d = 0; d < dot::dataset_count; ++d) {
            dot::fill(d, x.data() + 1, y.data() + 1, n);              // start one element in: unaligned
            std::vector<double> dx(x.begin(), x.end()), dy(y.begin(), y.end());
            const float *px = x.data() + 1, *py = y.data() + 1;
            const double ref = dot::reference(px, py, n), mag = dot::magnitude(px, py, n);
            const double g32 = n * dot::unit_roundoff_f32 / (1 - n * dot::unit_roundoff_f32);
            const double g64 = n * dot::unit_roundoff_f64 / (1 - n * dot::unit_roundoff_f64);
            CHECK(dot::measure(dot::dot_f32(px, py, n), ref, mag).scaled <= g32);
            CHECK(dot::measure(simd::dot_f32(px, py, n), ref, mag).scaled <= g32);
            CHECK(dot::measure(dot::dot_f64(dx.data() + 1, dy.data() + 1, n), ref, mag).scaled <= g64);
            CHECK(dot::measure(simd::dot_f64(dx.data() + 1, dy.data() + 1, n), ref, mag).scaled <= g64);
            CHECK(dot::measure(dot::dot_mixed(px, py, n), ref, mag).scaled <= g64);
        }
    }
    std::printf("Dot tests passed (%s)\n", simd::kernel_name());
    return 0;
}
