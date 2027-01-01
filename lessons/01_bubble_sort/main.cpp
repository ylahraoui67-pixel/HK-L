#include "algorithms/bubble_sort.hpp"

#include <iostream>
#include <vector>

int main() {
    std::vector<int> numbers = {5, 1, 4, 2, 8};
    unsigned long swaps = 0;

    hkl::bubble_sort(numbers, &swaps);

    std::cout << "Sorted:";
    for (int number : numbers) {
        std::cout << ' ' << number;
    }
    std::cout << "\nSwaps: " << swaps << '\n';
    return 0;
}
