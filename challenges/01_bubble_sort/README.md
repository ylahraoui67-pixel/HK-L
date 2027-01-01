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

For now, exercises are solved locally, then checked with `ctest --test-dir build --output-on-failure`. Automatic untrusted code execution on a web server is **not implemented**.
