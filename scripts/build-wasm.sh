#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p build web
${CXX_WASM:-clang++} --target=wasm32 -std=c++17 -O3 -nostdlib -ffreestanding \
    -fno-exceptions -fno-rtti -Wl,--no-entry -Wl,--strip-all \
    core/lab.cpp -o build/lab.wasm
# Keep the small module inline so the app can also run from a file URL.
printf 'const HKL_WASM = "' > web/engine.js
base64 < build/lab.wasm | tr -d '\n' >> web/engine.js
printf '";\n' >> web/engine.js
