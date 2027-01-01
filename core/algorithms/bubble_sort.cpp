#include "algorithms/bubble_sort.hpp"

#include <algorithm>
#include <cstddef>

namespace hkl {

void bubble_sort(std::vector<int>& values, unsigned long* swaps) {
    if (swaps != nullptr) {
        *swaps = 0;
    }

    for (std::size_t end = values.size(); end > 1; --end) {
        bool changed = false;
        for (std::size_t i = 1; i < end; ++i) {
            if (values[i - 1] > values[i]) {
                std::swap(values[i - 1], values[i]);
                changed = true;
                if (swaps != nullptr) {
                    ++(*swaps);
                }
            }
        }
        if (!changed) {
            break;
        }
    }
}

}  // namespace hkl
