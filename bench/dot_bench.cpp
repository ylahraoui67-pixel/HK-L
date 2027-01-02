// Native dot-product precision benchmark.
// Same deterministic inputs for every variant; generation, reference and printing stay outside
// the timed loops. Usage: hkl_dot_bench [--quick] [--sizes 1024,16384] [--batches 15]
//                                       [--min-batch-ms 5] [--csv FILE]
#include "numerics/dot.hpp"
#include "numerics/dot_simd.hpp"

#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>

#if defined(__APPLE__)
#include <pthread.h>
#include <sys/sysctl.h>
#endif
#if defined(__unix__) || defined(__APPLE__)
#include <sys/utsname.h>
#endif

#ifndef HKL_BUILD_FLAGS
#define HKL_BUILD_FLAGS "unknown"
#endif
#ifndef HKL_BUILD_TYPE
#define HKL_BUILD_TYPE "unknown"
#endif

namespace {
using hkl::dot::index_t;

struct Inputs {
    std::vector<float> x, y;      // FP32 inputs
    std::vector<double> dx, dy;   // the same values widened exactly to FP64
};

struct Variant {
    const char *name;
    int bytes;                    // bytes per stored element
    bool vector;                  // architecture-specific kernel
    double (*run)(const Inputs &, index_t);
};
double run_f32(const Inputs &in, index_t n) { return hkl::dot::dot_f32(in.x.data(), in.y.data(), n); }
double run_f64(const Inputs &in, index_t n) { return hkl::dot::dot_f64(in.dx.data(), in.dy.data(), n); }
double run_mixed(const Inputs &in, index_t n) { return hkl::dot::dot_mixed(in.x.data(), in.y.data(), n); }
double run_simd_f32(const Inputs &in, index_t n) { return hkl::simd::dot_f32(in.x.data(), in.y.data(), n); }
double run_simd_f64(const Inputs &in, index_t n) { return hkl::simd::dot_f64(in.dx.data(), in.dy.data(), n); }

const Variant variants[] = {
    {"scalar FP32", 4, false, run_f32},
    {"scalar FP64", 8, false, run_f64},
    {"scalar FP32 in, FP64 sum", 4, false, run_mixed},
    {"SIMD FP32", 4, true, run_simd_f32},
    {"SIMD FP64", 8, true, run_simd_f64},
};
constexpr int variant_count = sizeof variants / sizeof variants[0];

// Stop the compiler from deleting or hoisting the timed calls.
volatile double sink;
inline void clobber() {
#if defined(__GNUC__) || defined(__clang__)
    asm volatile("" ::: "memory");
#endif
}

using Clock = std::chrono::steady_clock;
double batch_ns(const Variant &v, const Inputs &in, index_t n, long reps) {
    double (*volatile fn)(const Inputs &, index_t) = v.run;   // opaque call, no inlining
    const auto t0 = Clock::now();
    for (long r = 0; r < reps; ++r) {
        sink = fn(in, n);
        clobber();
    }
    const auto t1 = Clock::now();
    return std::chrono::duration<double, std::nano>(t1 - t0).count() / double(reps);
}

double quantile(std::vector<double> v, double q) {
    std::sort(v.begin(), v.end());
    const double pos = q * double(v.size() - 1);
    const std::size_t i = std::size_t(pos);
    const double f = pos - double(i);
    return i + 1 < v.size() ? v[i] * (1 - f) + v[i + 1] * f : v[i];
}

std::string cpu_name() {
#if defined(__APPLE__)
    char buf[256];
    std::size_t len = sizeof buf;
    if (sysctlbyname("machdep.cpu.brand_string", buf, &len, nullptr, 0) == 0) return buf;
#elif defined(__linux__)
    if (FILE *f = std::fopen("/proc/cpuinfo", "r")) {
        char line[512];
        std::string found;
        while (std::fgets(line, sizeof line, f)) {
            if (!std::strncmp(line, "model name", 10) || !std::strncmp(line, "Model", 5)) {
                const char *c = std::strchr(line, ':');
                if (c) { found = c + 2; found.erase(found.find_last_not_of("\n ") + 1); break; }
            }
        }
        std::fclose(f);
        if (!found.empty()) return found;
    }
#endif
    return "unknown";
}
std::string cpu_family() {
#if defined(__aarch64__) && defined(__APPLE__)
    return "Apple Silicon (arm64)";
#elif defined(__aarch64__)
    return "AArch64";
#elif defined(__x86_64__) || defined(_M_X64)
#if defined(__APPLE__)
    int translated = 0;
    std::size_t len = sizeof translated;
    if (sysctlbyname("sysctl.proc_translated", &translated, &len, nullptr, 0) == 0 && translated)
        return "x86-64 under Rosetta 2 on Apple Silicon (timings not representative)";
#endif
    const std::string n = cpu_name();
    if (n.find("Intel") != std::string::npos) return "Intel x86-64";
    if (n.find("AMD") != std::string::npos) return "AMD x86-64";
    return "x86-64";
#else
    return "other";
#endif
}
std::string os_name() {
#if defined(__unix__) || defined(__APPLE__)
    utsname u;
    if (uname(&u) == 0) return std::string(u.sysname) + " " + u.release + " " + u.machine;
#endif
    return "unknown";
}
std::string compiler() {
#if defined(__clang__)
    return std::string("clang ") + __clang_version__;
#elif defined(__GNUC__)
    return std::string("gcc ") + __VERSION__;
#elif defined(_MSC_VER)
    return "MSVC " + std::to_string(_MSC_VER);
#else
    return "unknown";
#endif
}

std::vector<index_t> parse_sizes(const char *s) {
    std::vector<index_t> out;
    while (*s) {
        char *end;
        const unsigned long long v = std::strtoull(s, &end, 10);
        if (end == s) break;
        out.push_back(index_t(v));
        s = *end == ',' ? end + 1 : end;
    }
    return out;
}
}  // namespace

int main(int argc, char **argv) {
    std::vector<index_t> sizes = {1024, 16384, 262144, 4194304};
    int batches = 15;
    double min_batch_ms = 5;
    const char *csv_path = nullptr;
    for (int i = 1; i < argc; ++i) {
        if (!std::strcmp(argv[i], "--quick")) { sizes = {1000, 4099}; batches = 3; min_batch_ms = 0.2; }
        else if (!std::strcmp(argv[i], "--sizes") && i + 1 < argc) sizes = parse_sizes(argv[++i]);
        else if (!std::strcmp(argv[i], "--batches") && i + 1 < argc) batches = std::max(3, std::atoi(argv[++i]));
        else if (!std::strcmp(argv[i], "--min-batch-ms") && i + 1 < argc) min_batch_ms = std::atof(argv[++i]);
        else if (!std::strcmp(argv[i], "--csv") && i + 1 < argc) csv_path = argv[++i];
        else { std::fprintf(stderr, "Unknown argument: %s\n", argv[i]); return 2; }
    }
    if (sizes.empty()) { std::fprintf(stderr, "No sizes given\n"); return 2; }
#if defined(__APPLE__)
    // Ask macOS for a performance core. macOS offers no hard pinning, so spread can still appear.
    pthread_set_qos_class_self_np(QOS_CLASS_USER_INTERACTIVE, 0);
#endif

    std::printf("HK-L native dot-product benchmark\n");
    std::printf("CPU:       %s (%s)\n", cpu_name().c_str(), cpu_family().c_str());
    std::printf("OS:        %s\n", os_name().c_str());
    std::printf("Compiler:  %s\n", compiler().c_str());
    std::printf("Build:     %s, flags \"%s\"\n", HKL_BUILD_TYPE, HKL_BUILD_FLAGS);
    std::printf("SIMD:      %s\n", hkl::simd::kernel_name());
    std::printf("Method:    seed %u, 1 warm-up batch, %d batches, variant order rotates per batch,\n"
                "           each batch >= %.1f ms, time per call = batch time / calls\n\n",
                hkl::dot::default_seed, batches, min_batch_ms);

    FILE *csv = csv_path ? std::fopen(csv_path, "w") : nullptr;
    if (csv_path && !csv) { std::fprintf(stderr, "Cannot write %s\n", csv_path); return 1; }
    if (csv) std::fprintf(csv, "section,size,variant,dataset,input_bytes,calls_per_batch,median_ns,q1_ns,q3_ns,min_ns,max_ns,ns_per_element,result,reference,abs_error,rel_error,scaled_error,bound_gamma_n\n");

    int failures = 0;
    for (const index_t n : sizes) {
        Inputs in;
        in.x.resize(n); in.y.resize(n);
        hkl::dot::fill(hkl::dot::Positive, in.x.data(), in.y.data(), n);
        in.dx.assign(in.x.begin(), in.x.end());
        in.dy.assign(in.y.begin(), in.y.end());

        // Calibrate: grow calls per batch until one batch lasts min_batch_ms. This also warms up.
        long reps[variant_count];
        for (int v = 0; v < variant_count; ++v) {
            long r = 1;
            while (batch_ns(variants[v], in, n, r) * double(r) < min_batch_ms * 1e6 && r < (1L << 30)) r *= 2;
            reps[v] = r;
            batch_ns(variants[v], in, n, r);   // warm-up batch at the final size
        }
        std::vector<double> samples[variant_count];
        for (int b = 0; b < batches; ++b)
            for (int k = 0; k < variant_count; ++k) {
                const int v = (b + k) % variant_count;
                samples[v].push_back(batch_ns(variants[v], in, n, reps[v]));
            }

        std::printf("n = %zu elements, positive dataset\n", std::size_t(n));
        std::printf("  %-26s %11s %12s %23s %9s %10s\n", "variant", "input bytes", "median ns", "IQR ns (q1 - q3)", "ns/elem", "vs FP32");
        const double base = quantile(samples[0], .5);
        for (int v = 0; v < variant_count; ++v) {
            const auto &s = samples[v];
            const double med = quantile(s, .5), q1 = quantile(s, .25), q3 = quantile(s, .75);
            const double lo = *std::min_element(s.begin(), s.end()), hi = *std::max_element(s.begin(), s.end());
            const double bytes = 2.0 * double(n) * variants[v].bytes;
            std::printf("  %-26s %11.0f %12.1f %11.1f - %-11.1f %9.3f %9.2fx\n", variants[v].name, bytes, med, q1, q3,
                        n ? med / double(n) : 0.0, base / med);
            if (csv) std::fprintf(csv, "time,%zu,%s,positive,%.0f,%ld,%.3f,%.3f,%.3f,%.3f,%.3f,%.5f,,,,,,\n", std::size_t(n),
                                  variants[v].name, bytes, reps[v], med, q1, q3, lo, hi, n ? med / double(n) : 0.0);
        }

        std::printf("  accuracy against the exact reference (relative error undefined when the reference is 0)\n");
        std::printf("  %-11s %-26s %24s %11s %11s %11s %11s\n", "dataset", "variant", "result", "abs error", "rel error", "scaled", "bound gamma_n");
        for (int d = 0; d < hkl::dot::dataset_count; ++d) {
            hkl::dot::fill(d, in.x.data(), in.y.data(), n);
            std::copy(in.x.begin(), in.x.end(), in.dx.begin());
            std::copy(in.y.begin(), in.y.end(), in.dy.begin());
            const double ref = hkl::dot::reference(in.x.data(), in.y.data(), n);
            const double mag = hkl::dot::magnitude(in.x.data(), in.y.data(), n);
            std::printf("  %-11s %-26s %24.17g\n", hkl::dot::dataset_name(d), "exact reference", ref);
            for (int v = 0; v < variant_count; ++v) {
                const double r = variants[v].run(in, n);
                const auto e = hkl::dot::measure(r, ref, mag);
                const bool single = variants[v].bytes == 4 && v != 2;
                const double nu = double(n) * (single ? hkl::dot::unit_roundoff_f32 : hkl::dot::unit_roundoff_f64);
                const double bound = nu < 1 ? nu / (1 - nu) : INFINITY;   // gamma_n from Higham, section 3.1
                char rel[32];
                if (e.relative_defined) std::snprintf(rel, sizeof rel, "%11.3e", e.relative);
                else std::snprintf(rel, sizeof rel, "%11s", "undefined");
                std::printf("  %-11s %-26s %24.17g %11.3e %s %11.3e %11.3e\n", "", variants[v].name, r, e.absolute, rel, e.scaled, bound);
                if (e.scaled > 1.01 * bound) { std::printf("  ERROR: scaled error exceeds gamma_n\n"); ++failures; }
                if (csv) std::fprintf(csv, "accuracy,%zu,%s,%s,,,,,,,,,%.17g,%.17g,%.6e,%s,%.6e,%.6e\n", std::size_t(n), variants[v].name,
                                      hkl::dot::dataset_name(d), r, ref, e.absolute, e.relative_defined ? std::to_string(e.relative).c_str() : "",
                                      e.scaled, bound);
            }
        }
        std::printf("\n");
    }
    if (csv) std::fclose(csv);
    std::printf("Microbenchmark only: one kernel, warm caches for small n, no surrounding model code.\n");
    return failures ? 1 : 0;
}
