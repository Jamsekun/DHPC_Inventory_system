# knowledge_base

Read this contract before a product change. A docs-only wording fix does not need the rest of the close.

## Before the change

Read `.cursor/hooks/graphify-recall.md` when its prompt block equals the current message. Follow `.cursor/rules/graphify.mdc`. Then read [[Hub]], the [[Decision Log]], [[Open Questions]], and the plan sections the task touches.

Read `.cursor/skills/data-architect/SKILL.md` when the change touches masters, logs, keys, relationships, uploads, posting, or calculated stock.

The graph names the note. It does not replace the plan at `docs/DHPC_Inventory_Complete_Plan.md`.

One command per chat:

```
@docs/commands/<one command>.md

<what you want, in one or two sentences>
<the sheet, script, or page name>
```

## Close

Write a session at the close of every other command. Sessions live in `DHPC_Inventory_Knowledge_Base/Sessions/` and stay out of the graph.

Add a [[Decision Log]] row only when the prompt says the rule is locked. Completing the work is not a lock.

Add a lesson only for a mistake, a surprise, or a rule that had to change. The file name is `Lessons/LL-YYYY-MM-DD-NNN Short title.md` with sections Date, What happened, and What to do next time.

Add a [[Backlog]] row for an idea that was not approved.

Update [[Hub]] only when the build actually moved.

From the project root, run `graphify update .` after the notes or code change. Do not run a semantic extract.
