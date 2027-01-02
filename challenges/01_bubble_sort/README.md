# Challenge 01 — Sort without std::sort

**Level:** Beginner C++ · **Topic:** arrays, loops, conditions

Implement `bubble_sort(std::vector<int>& values, unsigned long* swaps)` so that:

- The vector becomes sorted in ascending order.
- When `swaps` is not null, store the number of adjacent swaps.
- Empty arrays and arrays with one item work.
- Already sorted arrays report zero swaps.
- Repeated values are preserved.

**Examples**

- `[3, 1, 2]` → `[1, 2, 3]`, 2 swaps
- `[1, 2, 3]` → `[1, 2, 3]`, 0 swaps
- `[2, 2, 1]` → `[1, 2, 2]`, 2 swaps

**Hint:** Use nested loops and an early-exit flag.

This full-function challenge runs locally. Edit `core/algorithms/bubble_sort.cpp`, then from the repository root run:

```bash
cmake -S . -B build
cmake --build build
(cd build && ctest --output-on-failure)
```

Rebuild after every edit. Try writing your own before comparing with the reference implementation. The web app has a separate short exercise on the swap condition.
