# HK-L Academy

Learn how a C function grows into a prediction, then watch a neural network learn. Youssef and Anas built HK-L for students who want to see the calculations behind machine learning.

## Run the app

Open **web/index.html** in a modern browser with JavaScript and WebAssembly enabled. Keep the other files in the same directory. For a consistent local address and saved progress, run this from the repository root.

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory web
```

Open [the first lesson](http://127.0.0.1:8080/#academy/0) or [the playground](http://127.0.0.1:8080/#playground). The web app includes a compiled C++17 module and has no package installation step.

## Try one experiment

1. Pick **Logistic regression** and **XOR**. Click **Train** and look at the shape of the boundary.
2. Select **Neural network** with **XOR**, **Tanh** and a learning rate of 0.20. Start training and pause after a few hundred epochs.
3. Compare test accuracy. Click a point on the chart to see its predicted probability. Remove a layer and repeat.

The generator produces 120 examples with a fixed seed. Training uses 96 of them. The other 24 measure classification accuracy or mean absolute error for linear regression. These small synthetic datasets support learning. They cannot establish performance on real-world tasks.

## What you can study

- **Academy and Challenges** pair 15 English and Moroccan Darija lessons with short numeric expressions. The checker supports arithmetic, comparisons and the conditional operator. The first four exercises use integer division. The remaining ones use decimal arithmetic. Progress is saved in this browser when local storage is available.
- **Visualizer** steps through bubble, selection and insertion sort, plus linear and binary search. The timeline shows comparisons and swaps.
- **AI Playground** runs linear regression, logistic regression, nearest-neighbor voting and a dense network with one or two hidden layers. Change the width, activation or learning rate and inspect the result.
- **Benchmarks** asks when lower precision makes a dot product faster. It times FP32, FP64 and FP32 inputs with an FP64 sum in WebAssembly at three sizes, with a median and interquartile range for each. It also measures error against an exact reference on positive, cancelling and zero-sum data. Lesson 15 asks for a prediction before the run and questions after it. The [experiment report](docs/experiments/dot-precision.md) gives native and WebAssembly results separately.
- **AI Playground** also shows a worked forward pass for the neural network and checks one backpropagation gradient against a numerical derivative. Training loss and held-out loss are shown side by side.

For a complete C++ function, try the [native Bubble Sort lesson](lessons/01_bubble_sort/README.md) and [local challenge](challenges/01_bubble_sort/README.md). The browser checker accepts a small subset of expressions. It has no compiler, account system or server-side code runner.

## Developer checks

Use CMake 3.16 or newer, a C++17 compiler and Node.js 20 or newer.

```sh
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release -DCMAKE_EXPORT_COMPILE_COMMANDS=ON
cmake --build build --parallel 2
(cd build && ctest --output-on-failure)
./build/hkl_bubble_sort
./build/hkl_dot_bench
node tests/web.cjs
```

The example prints `Sorted: 1 2 4 5 8` and `Swaps: 4`. `hkl_dot_bench` prints the CPU, compiler, flags, timings and errors for the precision experiment (`--quick` for a short run, `--csv FILE` to save). CTest covers the native implementation, numerical gradient checks, the exact dot-product reference, SIMD tails and unaligned inputs, and a short benchmark run. The Node tests load the actual embedded module and check the lesson answers, algorithms, benchmark results and model behavior.

## Change the browser engine

[core/lab.cpp](core/lab.cpp) contains the browser algorithms, model training and matrix operation. The dot-product kernels, data generator and exact reference live in [core/numerics/dot.hpp](core/numerics/dot.hpp), which the native benchmark shares. The architecture-specific SIMD kernel in `core/numerics/dot_simd.cpp` is native only. The browser supplies the exponential and logarithm functions. To regenerate [web/engine.js](web/engine.js), put a WebAssembly-enabled Clang and wasm-ld on PATH and run the commands below. Apple's Clang can compile for wasm32, but macOS has no `wasm-ld`. Install LLD, for example with Homebrew's `lld` package. Set CXX_WASM to the compiler path if necessary.

```sh
sh scripts/build-wasm.sh
node tests/web.cjs
```

Commit the regenerated module alongside its source. CI tests the bundled version before rebuilding and testing it again. The app uses HTML, CSS and plain JavaScript for interaction, SVG for the network and canvas for predictions. Edit [web/course.js](web/course.js) to change the lessons.

See [the roadmap](docs/ROADMAP.md), [contributing guide](CONTRIBUTING.md) and [license](LICENSE).
