#include "algorithms/bubble_sort.hpp"

#include <iostream>
#include <vector>

static bool check(std::vector<int> values,
                  const std::vector<int>& expected,
                  unsigned long expected_swaps) {
    unsigned long swaps = 999;
    hkl::bubble_sort(values, &swaps);
    return values == expected && swaps == expected_swaps;
}

int main() {
    const bool passed =
        check({}, {}, 0) &&
        check({5}, {5}, 0) &&
        check({1, 2, 3}, {1, 2, 3}, 0) &&
        check({3, 1, 2}, {1, 2, 3}, 2) &&
        check({2, 2, 1}, {1, 2, 2}, 2) &&
        check({3, 2, 1}, {1, 2, 3}, 3);

    std::vector<int> values = {4, 1, 3};
    hkl::bubble_sort(values);
    const bool null_swaps_ok = values == std::vector<int>{1, 3, 4};

    if (!passed || !null_swaps_ok) {
        std::cerr << "Bubble Sort tests FAILED\n";
        return 1;
    }
    std::cout << "Bubble Sort tests PASSED\n";
    return 0;
}
