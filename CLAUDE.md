## Memory: `docs/vault/` is this project's memory
It's an Obsidian vault of linked notes covering architecture, apps, features, runbooks and decisions. Use it instead of re-deriving what's already recorded. Only this project's vault applies here.

### At the start
- A SessionStart hook (`.claude/settings.json`) loads `docs/vault/Index.md` into context. If it's missing, read the index yourself.
- Before working on an area, read its note, plus the latest note in `Sessions/` if one exists.
- The vault can lag behind the code. If they disagree, trust the code and fix the note.

### While working and before stopping
Before you finish a task, update the vault:
- Edit the notes for any area you changed, so behaviour, files, endpoints, models, jobs and env vars stay current.
- Add a note in `Decisions/` (from `Templates/Decision.md`) for any decision with a "why".
- Add gotchas to the relevant note or runbook.
- For work spanning a session or left unfinished, write `Sessions/YYYY-MM-DD-<topic>.md` from `Templates/Session.md`.
- Link with `[[Note Name]]` (note names are unique). Add new notes to `Index.md`.
- Keep notes short and factual. Never put secrets, tokens or passwords in the vault.

@AGENTS.md
