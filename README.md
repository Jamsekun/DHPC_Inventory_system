# DHPC Inventory System

DHPC inventory keeps one auditable record of Leanbots and materials. The Google Sheet is that record. Apps Script will hold the logic later. `site/` is a static transaction UI for four Leanbot movements.

The locked spec is [docs/DHPC_Inventory_Complete_Plan.md](docs/DHPC_Inventory_Complete_Plan.md). The knowledge base is [DHPC_Inventory_Knowledge_Base/README.md](DHPC_Inventory_Knowledge_Base/README.md).

This repository is meant to stay private. Publish `site/` later from that private GitHub repo, and only after you ask. GitHub Pages would host static files. It is not a database.

The Sheet is the record. Questions start with `.cursor/hooks/graphify-recall.md` when its prompt block matches, then one `graphify query` of no more than 80 words.

One command per chat:

```
@docs/commands/<one command>.md

<what you want, in one or two sentences>
<the sheet, script, or page name>
```

AppSheet is undesigned. `docs/NEW Leanbot Inventory.xlsx` stays untracked. Do not put secrets, tokens, or account keys in the repo.

No spreadsheet is linked. Nothing in `site/` posts a transaction.
