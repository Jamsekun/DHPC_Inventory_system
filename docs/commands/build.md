# build

Read [knowledge_base.md](knowledge_base.md) first.

The prompt names one target: sheet structure, Apps Script, or pages. Change that target and stop.

- Sheet structure means `apps-script/` and the column definitions. Read `.cursor/skills/sheet-structure/SKILL.md` and `.cursor/skills/data-architect/SKILL.md`.
- Apps Script means the server code that will later run inside the spreadsheet. Read `.cursor/skills/sheet-structure/SKILL.md` when the change touches tabs, columns, keys, calculated fields, or protection intent. Read `.cursor/skills/data-architect/SKILL.md` when it touches masters, logs, keys, uploads, posting, or calculated stock.
- Pages means `site/` only. Read `.cursor/skills/pages-transactions/SKILL.md`. Read `.cursor/skills/data-architect/SKILL.md` when the page change posts stock, uploads a file, or changes a master.

Follow the data-architect checklist on that build. Implement only what the plan or a decision already settles. Stop when the skill and the plan disagree.

Follow the plan sections the target touches, then the [[Decision Log]] where it has spoken.

Run the knowledge-base close, including `graphify update .` from the project root.
