# Repo Rules

- Before searching the repo, read `CODEBASE_MAP.md` once to identify target files.
- Never open lockfiles, build outputs, or dependency folders.
- Read only relevant line ranges after locating symbols with `rg -n`.
- Run ONLY the single test file or filter for modified code with quiet flags (`-q` / `--silent`). Max 3 new unit tests per task.
