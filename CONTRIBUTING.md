# Contributing to HK-L

Thanks for helping build HK-L!

## Workflow

1. Open an issue describing the lesson, algorithm, test, or bug.
2. Create a branch from `main` (example: `feature/binary-search`).
3. Keep changes focused and document the learning objective.
4. Add or update tests for algorithm changes.
5. Run CMake, build, and CTest locally.
6. Open a pull request. Ask the other collaborator to review before merging.

For genuine joint work, Git supports a `Co-authored-by: Name <verified-email>` trailer at the end of the commit message. Only credit people who actually contributed.

## Guidelines

- Prefer readable C/C++ with clear explanations over clever one-liners.
- Keep user-supplied code out of server processes; safe sandboxed execution is a later security milestone.
- For benchmarks, report hardware, compiler flags, data size, measurement method, and repeated runs.
- Keep personal data, API keys, passwords, and .env files out of Git.
