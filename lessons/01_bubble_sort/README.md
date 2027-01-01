# Lesson 01 — Bubble Sort (C++)

**Goal:** Understand how sorting works using a sequence of neighbor comparisons.

## Idea

Compare adjacent values. If the left value is larger than the right value, swap them. After one full pass, the largest value has moved to the end. Repeat for the remaining elements. If a pass makes zero swaps, stop early.

Example: `[5, 1, 4, 2]`

1. Compare 5 and 1 → swap → `[1, 5, 4, 2]`
2. Compare 5 and 4 → swap → `[1, 4, 5, 2]`
3. Compare 5 and 2 → swap → `[1, 4, 2, 5]`
4. Continue until `[1, 2, 4, 5]`.

## Think first

- What happens if the input is empty?
- How many swaps are needed for an already sorted list?
- What does the `changed` flag achieve?

## Practice

Read [the challenge](../../challenges/01_bubble_sort/README.md). Try to write the function yourself before looking at the implementation in `core/algorithms/bubble_sort.cpp`.

## Complexity

Worst case and average case: `O(n²)` comparisons. Best case with early exit: `O(n)` comparisons. Extra auxiliary space: `O(1)`.
