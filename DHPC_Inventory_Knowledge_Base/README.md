# README

This folder is the DHPC inventory knowledge base. It records decisions, open questions, backlog ideas, lessons, and session history. It does not replace the spec.

Authority when notes disagree:

1. A later [[Decision Log]] row that names what it supersedes.
2. [The complete plan](../docs/DHPC_Inventory_Complete_Plan.md).
3. The Apps Script and the site, for what was built. A breach does not rewrite the decision.

Where the log is silent, the plan stands. Code and `site/` show what was built. When they break a locked decision, record the breach in the session and ask. Leave the decision text unchanged.

Start at [[Hub]].

## Command tag

One command per chat:

```
@docs/commands/<one command>.md

<what you want, in one or two sentences>
<the sheet, script, or page name>
```

Every command except a docs-only wording fix reads [the knowledge-base command](../docs/commands/knowledge_base.md) first.

## Retrieval path

1. Read `.cursor/hooks/graphify-recall.md` when its prompt block equals the current message.
2. Follow `.cursor/rules/graphify.mdc`.
3. Run one `graphify query` of no more than 80 words.
4. Read the note that query names.

The graph is `graphify-out/graph.json`. Refresh it with `graphify update .` from the project root. That update is AST-only. A semantic LLM extract waits for its own decision. See [[Decision Log]].
