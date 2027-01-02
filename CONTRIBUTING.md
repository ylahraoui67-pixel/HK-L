# Contributing to HK-L

Thanks for helping build HK-L!

## Workflow

1. Open an issue describing the lesson, algorithm, test, or bug.
2. Create a branch from `main` (example: `feature/binary-search`).
3. Keep changes focused and document the learning objective.
4. Add or update tests for algorithm changes.
5. Run the [developer checks](README.md#developer-checks). If you change the C++ browser engine, rebuild the module and include the generated file.
6. Open a pull request. Ask the other collaborator to review before merging.

For genuine joint work, Git supports a `Co-authored-by: Name <verified-email>` trailer at the end of the commit message. Only credit people who actually contributed.

## Guidelines

- Prefer readable C/C++ with clear explanations over clever one-liners.
- Keep the expression checker local. Avoid running submitted code on the server.
- For benchmarks, report hardware, compiler flags, data size, measurement method, and repeated runs.
- Keep personal data, API keys, passwords, and .env files out of Git.
