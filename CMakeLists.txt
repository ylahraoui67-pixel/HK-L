cmake_minimum_required(VERSION 3.16)
project(HKL VERSION 1.0.0 LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

add_library(hkl_algorithms core/algorithms/bubble_sort.cpp)
target_include_directories(hkl_algorithms PUBLIC ${CMAKE_CURRENT_SOURCE_DIR}/core)

add_executable(hkl_bubble_sort lessons/01_bubble_sort/main.cpp)
target_link_libraries(hkl_bubble_sort PRIVATE hkl_algorithms)

enable_testing()
add_executable(hkl_bubble_sort_tests tests/test_bubble_sort.cpp)
target_link_libraries(hkl_bubble_sort_tests PRIVATE hkl_algorithms)
add_test(NAME bubble_sort COMMAND hkl_bubble_sort_tests)

add_executable(hkl_lab_tests tests/lab.cpp)
add_test(NAME lab COMMAND hkl_lab_tests)
