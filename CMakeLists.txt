cmake_minimum_required(VERSION 3.16)
project(HKL VERSION 1.0.0 LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

add_library(hkl_algorithms core/algorithms/bubble_sort.cpp)
target_include_directories(hkl_algorithms PUBLIC ${CMAKE_CURRENT_SOURCE_DIR}/core)

add_executable(hkl_bubble_sort lessons/01_bubble_sort/main.cpp)
target_link_libraries(hkl_bubble_sort PRIVATE hkl_algorithms)

# Dot-product precision experiment. The portable kernels live in core/numerics/dot.hpp and are
# shared with the WebAssembly module; dot_simd.cpp is native only.
add_library(hkl_numerics core/numerics/dot_simd.cpp)
target_include_directories(hkl_numerics PUBLIC ${CMAKE_CURRENT_SOURCE_DIR}/core)
# Keep multiply and add as two roundings, as in WebAssembly. The SIMD kernel uses FMA explicitly.
if(CMAKE_CXX_COMPILER_ID MATCHES "Clang|GNU")
  target_compile_options(hkl_numerics PUBLIC -ffp-contract=off)
endif()

add_executable(hkl_dot_bench bench/dot_bench.cpp)
target_link_libraries(hkl_dot_bench PRIVATE hkl_numerics)
string(TOUPPER "${CMAKE_BUILD_TYPE}" HKL_BUILD_TYPE_UPPER)
string(STRIP "${CMAKE_CXX_FLAGS} ${CMAKE_CXX_FLAGS_${HKL_BUILD_TYPE_UPPER}} -ffp-contract=off" HKL_FLAGS)
target_compile_definitions(hkl_dot_bench PRIVATE
  HKL_BUILD_FLAGS="${HKL_FLAGS}" HKL_BUILD_TYPE="${CMAKE_BUILD_TYPE}")

enable_testing()
add_executable(hkl_bubble_sort_tests tests/test_bubble_sort.cpp)
target_link_libraries(hkl_bubble_sort_tests PRIVATE hkl_algorithms)
add_test(NAME bubble_sort COMMAND hkl_bubble_sort_tests)

add_executable(hkl_lab_tests tests/lab.cpp)
add_test(NAME lab COMMAND hkl_lab_tests)

add_executable(hkl_dot_tests tests/test_dot.cpp)
target_link_libraries(hkl_dot_tests PRIVATE hkl_numerics)
add_test(NAME dot COMMAND hkl_dot_tests)
add_test(NAME dot_bench_smoke COMMAND hkl_dot_bench --quick)
