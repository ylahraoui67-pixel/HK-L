#pragma once

#include <vector>

namespace hkl {

// Sort values in ascending order. Optional pointer counts adjacent swaps.
void bubble_sort(std::vector<int>& values, unsigned long* swaps = nullptr);

}  // namespace hkl
