# review

Read [knowledge_base.md](knowledge_base.md) first.

Review what has been built against the plan and the [[Decision Log]]. This command is read-only. Do not change code, sheet structure, `site/`, the Hub, or plan text. The only file it writes is its session note.

## Scope

The prompt names one area: `apps-script/`, `site/`, or the status and "Done when" lines in the plan and Hub. If the prompt names no area, review all three, but never the live spreadsheet.

## Steps

1. Read the accepted rows of the [[Decision Log]] and the plan sections the area touches.
2. Compare the area against each accepted row. Record each breach with its file and line.
3. Compare the Hub "Current build" section, each plan's status line, and each plan's "Done when" items against the repo. Record each mismatch as drift.
4. For `apps-script/`, check the headers in `SheetStructure.gs` against plan sections 4 and 6. Note any gap or a `headersAreComplete` flag that does not match. For masters, logs, uploads, posting, or calculated stock, also check the data-architect checklist in `.cursor/skills/data-architect/SKILL.md`. Record a gap. Do not fix it in this command.
5. Do not open the live Google Sheet or any Drive file. Opening one is hard to undo. Sheet state needs its own yes.
6. Use `graphify query` for lookups. Do not run a semantic extract.

## Output

Write a table in the session note with these columns: finding, file and line, decision or plan section, and status (`breach`, `drift`, or `gap`).

- A breach is a change that contradicts an accepted row. Ask the user before doing anything about it.
- Drift is a status or "Done when" line that does not match the repo. Propose the wording. Do not edit it.
- A gap is a plan item with no code or no note. Record it as an open question or a backlog row.

Do not rewrite decision text. Do not fix code in the same run.

## Close

Run the knowledge-base close. Write the session note and add it to the Session Index. Update [[Hub]] only if the build moved, which a review does not do. Run `graphify update .` from the project root if a note changed.
