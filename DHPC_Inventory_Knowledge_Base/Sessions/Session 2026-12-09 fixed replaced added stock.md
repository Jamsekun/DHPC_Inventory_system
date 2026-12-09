# Session 2026-12-09 fixed replaced added stock

## Objective

Revise the part-cell map so Fixed, Replaced, and Added update usable and damaged stock the way the repair visit actually uses parts.

## Work Done

- Section 5.2 now uses action `Fixed` instead of `Repaired`. `Fixed` leaves usable and damaged stock unchanged. `Replaced` decreases usable stock by 1 and increases damaged stock by 1. `Disposed` decreases that damaged stock by 1. `Added` decreases usable stock by 1 and leaves damaged stock unchanged.
- Section 7.5 keeps a storeroom transfer for usable stock that becomes damaged. A part taken off a Leanbot is newly damaged stock, and the new part is a release.
- [[Plan 02 Leanbot operations]], [[Plan 03 Materials]], and [[Plan 05 Hardening test migrate]] follow those lines. A historical Fixed/Replaced cell does not post stock.
- No [[Decision Log]] row. The live spreadsheet, Apps Script, and `docs/NEW Leanbot Inventory.xlsx` were not changed. `Removed` still has no stock effect.

## Decisions Made

None. Completing this work is not a lock.

## Mistakes / Problems

None.

## Solutions

None.

## Next Actions

- Lock these stock rules in the [[Decision Log]] only when asked.
- Give `Removed` a stock effect only when asked.

## Related Notes

- [[DHPC_Inventory_Complete_Plan]]
- [[Plan 02 Leanbot operations]]
- [[Plan 03 Materials]]
- [[Open Questions]]
