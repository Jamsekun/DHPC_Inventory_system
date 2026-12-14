# Open Questions

Keep the question text after it is answered. Mark it answered, and link the decision row. Do not delete the question.

## Section 8 authentication is not a login

- **status:** answered
- **plan section:** 8
- **decision:** [[Decision Log]] DEC-2026-12-10-002

A selected name from USER_MASTER attributes the action and is not a login. Privilege escalation must not be self-service. The authentication mechanism is unresolved.

Sheet structure and the static forms may proceed without it. See [[Decision Log]] DEC-2026-12-09-002 and [[Hub]].

## How many numbered delivery plans

- **status:** answered
- **plan section:** 21
- **decision:** [[Decision Log]] DEC-2026-12-09-005

Five numbered delivery plans with phases. Files live under `DHPC_Inventory_Knowledge_Base/Delivery Plans/`. The live spreadsheet is locked in DEC-2026-12-09-006.

## Where an office repair leaves the Leanbot

- **status:** answered
- **plan section:** 6
- **decision:** [[Decision Log]] DEC-2026-12-09-008

Stated 2026-12-09 and locked: after a successful office repair, that same transaction returns the Leanbot to its assigned school and logs the return. Sections 4.2 and 6.3 and [[Plan 02 Leanbot operations]] say this. Evidence: [[Leanbot checking workbooks]].

## How one part cell maps onto Presence, Functionality, and Action

- **status:** answered
- **plan section:** 5.2
- **decision:** [[Decision Log]] DEC-2026-12-09-009

Stated 2026-12-09 and locked: `Fixed` repairs the part in place and does not change stock. `Replaced` installs a new part, decreases usable stock by 1, and increases damaged stock by 1 because the old part is kept. `Disposed` then decreases damaged stock by 1 when that old part is thrown away. `Added` installs a missing part, decreases usable stock by 1, and leaves damaged stock unchanged. Sections 5.2, 7.5, [[Plan 02 Leanbot operations]], and [[Plan 03 Materials]] say this. Evidence: [[Leanbot checking workbooks]].

## Where a borrow stores its expected return date

- **status:** answered
- **plan section:** 6.4
- **decision:** [[Decision Log]] DEC-2026-12-10-003

Section 6.4 says an expected return date is optional, and that a supplied date which is overdue flags the borrow. Section 6.2 does not name a column for that date. The movement log therefore has nowhere to keep it, and the posting functions do not accept it. The return movement's transaction date and system timestamp are the actual return. Do not add a column until a decision names the field.

Resolved in the repo by DEC-2026-12-10-003: `LEANBOT_MOVEMENT_LOG` has an optional Expected Return Date, and `planBorrow_` stores a valid supplied date. The return movement's own date is still the actual return.

## Leanbot corrections and cancellations

- **status:** answered
- **plan section:** 9
- **decision:** [[Decision Log]] DEC-2026-12-10-002

Section 9 lets the same person correct or cancel within 24 hours of the system timestamp, and after that only an administrator. Section 8 still does not say how an administrator is proven.

The 24-hour path is source in `apps-script/Hardening.gs`. The original log line stays. After 24 hours, and when a later transaction makes reversal unsafe, the source refuses and writes nothing. A selected name cannot change Access Level / Role.

Resolved in the repo by DEC-2026-12-10-002: `correctionAccess_` allows a Google account listed in `SYSTEM_CONFIG` `ADMIN_EMAILS` after 24 hours. `USER_MASTER` Access Level / Role is still not proof of an administrator. A selected name still cannot change that role. The same decision also allows an authenticated administrator to change the role, and the source still refuses that change. That refusal stays until a later message says to allow it.

## Updating Sold or Leased after registration

- **status:** answered
- **plan section:** 6.1, 6.2, 6.3
- **decision:** [[Decision Log]] DEC-2026-12-11-002

`DEC-2026-12-09-012` allows `N/A` on `LEANBOT_MASTER` for office stock that is not yet sold or leased. Delivery is the later transaction that changes it. A delivery away from a DHPC place must record Sold or Leased. A delivery back to a DHPC place may set N/A. `LEANBOT_MOVEMENT_LOG` stores the resulting value. Other movements leave it unchanged.

## Component On Hand is not a locked stock rule

- **status:** answered
- **plan section:** 5, 7.4, DEC-2026-12-10-001
- **decision:** [[Decision Log]] DEC-2026-12-14-001

DEC-2026-12-10-001 says a component has no unit and is not a materials stock line. The page now creates, adjusts, and deactivates a component quantity on `COMPONENT_MASTER` (`On Hand`, `Minimum`, `Active/Inactive`) and appends `COMPONENT_STOCK_LOG`. A blank On Hand is not counted. A number, including 0, decreases by 1 when a completed repair uses Replaced or Added for that name.

Resolved by DEC-2026-12-14-001. The earlier decision text stays. A component still has no unit. It is counted on its own log, not on `MATERIALS_TRANSACTION_LOG`. The test-copy columns are an Omni prompt. The live spreadsheet was not opened.

