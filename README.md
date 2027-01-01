# HK-L — AI From Scratch

**Learn. Code. Visualize. Benchmark.**

HK-L is an open-source learning project by Youssef and Anas. Our mission is to make algorithms, machine learning, and neural networks understandable through step-by-step explanations, interactive visualizations, coding challenges, and transparent benchmarks.

## Vision

- **Academy:** small lessons progressing from C/C++ fundamentals to machine learning and deep learning.
- **Challenges:** testable programming exercises with clear expected outputs.
- **Visualizer:** watch algorithms and neural networks change one step at a time.
- **Benchmarks:** compare correctness, runtime, and memory use of different implementations.

Our computing core will be written in **C and C++**. The visual interface can use web technology, while keeping the algorithm implementation in C/C++ and eventually exposing it to the browser through WebAssembly.

## Version 0.1: Learning foundation

The first working lesson is a C++ implementation of **Bubble Sort**.

- Run the algorithm on a sample array.
- Print the final sorted output and total number of adjacent swaps.
- Solve a challenge by completing the sorting function.
- Run the starter tests via CMake/CTest.

This small foundation, verified with a C++17 compiler and GitHub Actions CMake/CTest checks on PR #6, will grow into ML and neural-network modules. CUDA, user accounts, in-browser code evaluation, and cloud compilation are **future milestones**, not current features.

## Build and test

Requires a C++17-compatible compiler and CMake 3.16 or newer.

```bash
cmake -S . -B build
cmake --build build
(cd build && ctest --output-on-failure)
./build/hkl_bubble_sort
```

The example prints `Sorted: 1 2 4 5 8` and `Swaps: 4`. Individual swap events and the interactive visualizer are planned, not yet implemented.

## Learning path

1. C/C++ fundamentals: functions, pointers, arrays, memory.
2. Data structures and algorithms: sorting, searching, complexity.
3. Math for ML: vectors, matrices, probability, derivatives.
4. Machine learning: regression, classification, clustering.
5. Neural networks: perceptron, activations, forward pass, backpropagation.
6. Deep learning: multilayer networks, CNNs and attention.
7. Performance: profiling, memory bandwidth, precision and CPU/GPU benchmarks.

## Repository layout

```text
lessons/              Step-by-step explanations
challenges/           Practice exercises
core/                 C++ implementations
tests/                C++ tests
docs/                 Roadmap and contribution notes
.github/workflows/    Continuous integration
```

## Collaborating

Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request. We welcome small, reviewable PRs with tests and explanations.

## License

See [LICENSE](LICENSE). Existing license remains unchanged.
