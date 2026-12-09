# Session 2026-12-09 review command

## Objective

Add a read-only `review` command so built code and notes can be checked against the plan and the locked decisions, which no existing command does.

## Work Done

- Added `docs/commands/review.md`. It reads the knowledge-base contract first, checks one named area (or `apps-script/`, `site/`, and the status lines), records breaches, drift, and gaps, and asks before any fix.
- The command does not open the live Google Sheet or any Drive file, and it does not run a semantic extract.
- Added this session to the Session Index.
- No code, `site/`, sheet, Hub, or plan text was changed.

## Decisions Made

None. The user approved adding the command. The prompt did not say the rule is locked, so there is no [[Decision Log]] row.

## Mistakes / Problems

None.

## Solutions

None.

## Next Actions

- Run `review` on `apps-script/` in its own chat to test the table format.
- Lock the command in the [[Decision Log]] only when asked.

## Related Notes

- [[Session Index]]
- `docs/commands/knowledge_base.md`
