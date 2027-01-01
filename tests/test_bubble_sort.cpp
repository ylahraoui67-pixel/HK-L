#include "algorithms/bubble_sort.hpp"

#include <cassert>
#include <vector>

static void check(std::vector<int> values,
                  const std::vector<int>& expected,
                  unsigned long expected_swaps) {
    unsigned long swaps = 999;
    hkl::bubble_sort(values, &swaps);
    assert(values == expected);
    assert(swaps == expected_swaps);
}

int main() {
    check({}, {}, 0);
    check({5}, {5}, 0);
    check({1, 2, 3}, {1, 2, 3}, 0);
    check({3, 1, 2}, {1, 2, 3}, 2);
    check({2, 2, 1}, {1, 2, 2}, 2);
    check({3, 2, 1}, {1, 2, 3}, 3);

    std::vector<int> values = {4, 1, 3};
    hkl::bubble_sort(values);
    assert((values == std::vector<int>{1, 3, 4}));
}
