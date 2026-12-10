# DHPC Inventory System --- Complete Planning Blueprint

**Platform:** Google Sheets + Google Apps Script\
**Project:** DHPC_Inventory\
**Planning status:** 65 planning questions completed\
**Purpose:** Establish one centralized, auditable inventory system for
Leanbots and materials.

------------------------------------------------------------------------

## 1. Project goals

The system must:

1.  Maintain a reliable master list of all Leanbots and a separate
    master list of materials.
2.  Make the central Google Sheets database the single source of truth.
3.  Integrate Leanbot inspections and checking records into the
    inventory system instead of creating disconnected workbooks.
4.  Record receiving, delivery, borrowing, returns, transfers, repairs,
    retirement, materials receipts, releases, damage and adjustments.
5.  Provide an easy-to-use dashboard.
6.  Generate monthly reports using Google Apps Script.
7.  Preserve transaction, inspection, correction, cancellation and
    master-data history.
8.  Protect calculated views and underlying transaction logs from
    ordinary direct editing.
9.  Support individual and bulk input workflows.
10. Support concurrent users without duplicate IDs or incorrect stock
    balances.

## 2. Core architecture

Use one central Google Sheets spreadsheet with Apps Script providing
application logic, menus, forms, validation, reporting, backup, search
and audit functionality.

Organize sheets into these groups:

-   **Master data:** official current records and controlled reference
    lists.
-   **Transaction database:** append-only operational history.
-   **Input interfaces:** individual pop-up forms and sheet-based bulk
    forms.
-   **Automated views:** calculated, protected inventory and stock
    views.
-   **Dashboard and reports:** current summaries and permanent monthly
    snapshots.
-   **System and audit:** configuration, dropdowns, logs, backup history
    and report history.

The master records and transaction logs are the source of truth.
Inventory views and dashboard figures must be derived from them rather
than maintained manually.

## 3. Leanbot identity and migration

### 3.1 Primary key

-   Leanbot Serial Number is the unique primary key.
-   Store serial numbers as text to preserve leading zeros.
-   Never generate a replacement serial number for an existing Leanbot.
-   Exact duplicate serial numbers must be blocked.

### 3.2 Unknown serial numbers

-   An inspection or transaction containing an unknown serial number
    must not automatically create a Leanbot record.
-   Flag it for review in a pending serial review queue.
-   A registered user may submit a registration/review request.
-   Registration must be completed through the approved registration
    workflow.
-   Preserve the source workbook, sheet and row references where
    available.

### 3.3 Historical migration

Use a hybrid migration:

-   Import the latest reliable inventory as the starting master records.
-   Import all usable historical checking, movement, repair and
    materials transactions.
-   Preserve original Excel files unchanged.
-   Preserve source workbook/sheet/row references where possible.
-   Flag duplicates, conflicts, missing IDs, unclear dates and
    unmappable statuses for review.
-   Do not automatically merge ambiguous records.
-   Do not treat incomplete historical records as verified current
    inventory.
-   Provide a migration review queue and reconciliation process.

Map the old workbook's words into the vocabulary in section 4. Do not
add status values for the old columns.

-   `AVAILABILITY` Available, with no assigned school, lands as
    Deployable and In Storage.
-   A delivery to a school lands as Already Deployed and Deployed.
-   A borrow note with no assigned school lands as Borrowed and
    Deployable.
-   An open repair of a kit that still has an assigned school lands as
    Already Deployed and Under Repair.
-   Sheet `STATUS` Complete, with a functional condition, lands as
    Overall Condition Functional.
-   Sheet `STATUS` Incomplete, meaning missing parts, lands as
    Defective.
-   An unrecorded or not-tested condition lands as Incomplete.
-   `FOR DEMO` stays in remarks. It is not its own field.
-   The old file has no Retired column. Retirement comes only from a
    retirement movement.
-   A checking cell that says Fixed/Replaced, Fixed/Repair, or
    Fixed/Replace does not choose Fixed or Replaced and does not change
    materials stock. Flag it for review.

## 4. Leanbot master data

### 4.1 Proposed `LEANBOT_MASTER` fields

-   Serial Number (primary key, text)
-   Kit Type ID / Kit Type
-   Version ID / Version
-   Model
-   Acquisition Date
-   Year Arrived
-   Acquisition Reference
-   Current Physical Location ID
-   Assigned School ID
-   Assigned Business Partner ID
-   Sold or Leased
-   Deployability (calculated)
-   Current Status (calculated)
-   Overall Condition (calculated)
-   Latest Completed Inspection Date
-   Latest Inspection ID
-   Repair Status
-   Remarks
-   Created At / Created By
-   Updated At / Updated By

Avoid redundant lifecycle fields. `Retired` is a Current Status value.

### 4.2 Deployability and Current Status are separate fields

**Deployability** values:

-   `Deployable`
-   `Not Deployable`
-   `Already Deployed`

**Current Status** values:

-   `In Storage`
-   `Deployed`
-   `Borrowed`
-   `Under Repair`
-   `Retired`

Illustrative combinations:

  -----------------------------------------------------------------------
  Deployability           Current Status          Meaning
  ----------------------- ----------------------- -----------------------
  Deployable              In Storage              Functional and ready
                                                  for assignment

  Already Deployed        Deployed                A school is assigned.
                                                  This includes a Sold
                                                  kit that will not be
                                                  repaired again:
                                                  Defective, still
                                                  assigned, and not for
                                                  classes.

  Deployable              Borrowed                Borrowed from DHPC
                                                  storage for a demo or
                                                  temporary use. The
                                                  assigned school stays
                                                  empty. Borrowed blocks
                                                  a new deployment.

  Not Deployable          In Storage              No school, at a DHPC
                                                  place, and Defective.
                                                  Not an open repair.

  Already Deployed        Under Repair            A school is still
                                                  assigned. Repair can
                                                  be at that school or
                                                  at a DHPC place.

  Not Deployable          Retired                 Retired from service.
                                                  The school and the
                                                  business partner are
                                                  cleared. The physical
                                                  location stays.
  -----------------------------------------------------------------------

Deployability follows the assigned school. While a school is assigned,
Deployability stays Already Deployed, including during repair, after a
failed repair visit, and after DHPC stops trying to fix a Sold kit.
With no school, a functional kit at a DHPC place is Deployable and In
Storage. With no school, a defective kit at a DHPC place is Not
Deployable and In Storage.

Current Status Under Repair takes precedence over Deployed for an open
repair. It does not change Deployability while the school remains.
Borrowed blocks a new deployment even when Deployability is Deployable.
Retirement sets Not Deployable and clears the school and the business
partner.

A failed repair visit that will be attempted again stays Under Repair
and Defective. The Leanbot stays at the place where that visit happened.

A successful repair at the assigned school sets Current Status to
Deployed and Overall Condition to Functional, leaves Deployability
Already Deployed, and leaves the school, the business partner, and the
physical location as they are.

A successful office repair is a repair done at a DHPC place. The same
transaction returns the Leanbot to its assigned school and logs that
return. Current Status becomes Deployed, Overall Condition becomes
Functional, and Deployability stays Already Deployed. The assigned
school and the business partner stay. The physical location becomes
that school. The log records the previous physical location and the
new physical location on that transaction.

When no school is assigned, a successful repair has no school to return
to. The physical location stays at the DHPC place. A functional kit
there is Deployable and In Storage.

A Defective kit cannot be put into classes. Reject that movement. A
Defective kit can still be moved for repair, including to its assigned
school, while Current Status stays Under Repair.

### 4.3 Overall condition

Values:

-   `Functional`
-   `Defective`
-   `Incomplete`

Rules:

-   Any required component missing or defective makes the Leanbot
    `Defective`.
-   If a required component has not been tested and no required
    component is missing/defective, the inspection is `Incomplete`.
-   Blank means unrecorded, not Working.
-   Only a finalized, complete inspection updates the official overall
    condition.
-   Incomplete drafts can be saved and reopened but do not overwrite the
    latest completed inspection.
-   If no completed inspection exists, overall condition is
    `Incomplete`.
-   Inspection approval is automatic; no separate approval workflow is
    required for completed inspections.

## 5. Leanbot inspections and checklist configuration

### 5.1 Checklist configuration

Use a hybrid checklist model:

-   Import the existing standard checklist as the default.
-   Allow administrators to customize required components by Kit Type +
    Version.
-   Preserve the exact checklist/component configuration used by each
    historical inspection.
-   Only components marked required affect inspection completion and
    overall condition.
-   All required components have equal importance; there is no
    critical/non-critical classification.

### 5.2 Component-level inspection fields

For each required component, record:

-   Presence: `Present`, `Missing`, `N/A`
-   Functionality: `Working`, `Defective`, `Not Tested`, `N/A`
-   Action: `None`, `Fixed`, `Replaced`, `Added`, `Removed`
-   Remarks

`Not Tested` is not the same as `Defective`. A blank value is
unrecorded. `N/A` is for a part that the kit type and version do not
include.

The word on the row maps like this:

-   `Working`: Present, Working, action `None`.
-   `Present`: Present, Not Tested, action `None`.
-   `Missing` or `Not Present`: Missing, `N/A`, action `None`.
-   `Defective` or `Not Working`: Present, Defective, action `None`.
-   `Fixed`: Present, Working, action `Fixed`.
-   `Replaced`: Present, Working, action `Replaced`.
-   `Added`: Present, Working, action `Added`.

A checklist component that can be Fixed, Replaced, or Added points at
one Material ID. The quantity for each of those actions is 1. The
Leanbot lines and the materials lines share one transaction reference
and post all-or-nothing. Usable stock cannot go below zero.

-   `Fixed` means the part was repaired in place. Usable stock and
    damaged stock stay as they are.
-   `Replaced` means a new part was installed and the old part came
    off. Usable stock decreases by 1. Damaged stock increases by 1,
    because the old part is kept. When that old part is thrown away,
    mark it `Disposed`: damaged stock then decreases by 1. Disposal
    can be on this same post or a later materials post. The log keeps
    the newly damaged line and the disposal line.
-   `Added` means a missing part was installed. Usable stock decreases
    by 1. Damaged stock stays as it is.
-   `Working`, `Present`, `Missing`, `Not Present`, `Defective`,
    `Not Working`, and `None` do not change stock.

A checking cell that only says Fixed/Replaced does not choose Fixed or
Replaced and does not change stock. Section 3.3 flags it. `Removed`
stays an action. This revision does not give `Removed` a stock effect.

### 5.3 Inspection history

Recommended tables:

-   `LEANBOT_INSPECTION_LOG`
-   `INSPECTION_COMPONENT_DETAILS`

Every inspection is append-only history. The master record reflects the
latest completed inspection only. Preserve incomplete drafts separately
and retain historical checklist definitions.

Support both:

-   Sheet-based bulk checking: one row per Leanbot serial number.
-   Pop-up individual inspection form.

Validate the whole bulk batch before posting. If any line fails
validation, hold the entire batch; do not partially post it.

Inspection history is searchable/viewable inside the system only. Do not
provide Excel, PDF or print export for inspection history.

## 6. Leanbot movements, locations and partners

### 6.1 Supported movement types

-   Receiving new Leanbots
-   Delivery to schools/business partners
-   Borrowing for events, demonstrations or temporary use
-   Returning borrowed Leanbots
-   Pull-out (changes the physical location only; the assigned school
    and the business partner stay)
-   Repair/maintenance
-   Repair will not be attempted again (Sold kits only)
-   Retirement/disposal
-   Transfer between schools, offices, or storage locations (the
    assigned school may change while the business partner stays)

### 6.2 Movement log

Recommended `LEANBOT_MOVEMENT_LOG` fields:

-   Transaction ID / Transaction Reference
-   Serial Number
-   Transaction Type
-   Transaction Date
-   Previous Physical Location
-   New Physical Location
-   Previous Assigned School
-   New Assigned School
-   Previous Assigned Business Partner
-   New Assigned Business Partner
-   Reference Document (optional external reference)
-   Processed By
-   Remarks
-   System Timestamp

Each serial number receives its own line/history entry. Multiple lines
in a bulk movement share one system transaction reference.

### 6.3 Separate location concepts

Track separately:

-   Physical Location
-   Assigned School
-   Assigned Business Partner
-   Sold or Leased (stored on the kit, not derived from the school or
    the partner)
-   Deployability
-   Current Status
-   Overall Condition

Physical location is an approved dropdown. There is no free-text
location entry. When the kit is at a school, the location value may be
that school's name. When the kit is at Alea Residences DHPC Ofc, the
location is a specific place, for example Black Box A, Black Box B,
Brown Box A, or James' Room. `LOCATION_MASTER` holds those values.
`PARTNER_MASTER` holds schools and business partners. The two Leanbot
ids both point at `PARTNER_MASTER`, and either id may be empty. A
movement may change one of these facts and leave the others.

A pull-out changes the physical location only. An explicit end of the
business partner clears the assigned school and must set the physical
location to a DHPC storage place in that same event. Retirement clears
the school and the business partner and leaves the physical location
as it is.

A repair at the assigned school leaves the physical location as it is.
A successful office repair, done at a DHPC place, returns the Leanbot
to its assigned school in that same transaction and logs the previous
location and the new location. A failed office visit leaves the
Leanbot at that DHPC place. With no assigned school, the location
stays at the DHPC place.

Sold and Leased are different when repair stops.

-   Sold. A person posts "Repair will not be attempted again." A failed
    repair visit does not post that movement. The kit becomes Deployed
    and stays Defective and Already Deployed. It still cannot go into
    classes. The business partner, the assigned school, and the
    physical location stay. DHPC does not replace that serial. The
    buyer buys another unit if a working one is needed. This is not
    retirement.
-   Leased. DHPC takes the defective serial out and replaces it with a
    different serial. The old serial's school clears and its location
    becomes a DHPC storage place, so it is Not Deployable and In
    Storage. The new serial carries the lease.

Historical transactions preserve the original location, school, and
business partner. Invalid combinations block submission, including any
movement that would put a Defective kit into classes.

### 6.4 Borrowing

-   Expected return date is optional.
-   If supplied and overdue, flag the borrowing as overdue.
-   If omitted, keep the borrowing open until an actual return is
    recorded.
-   Record actual return date/time automatically.
-   Dashboard overdue alerts apply only where an expected return date
    exists.

## 7. Materials inventory

### 7.1 Scope

Track both consumables and equipment/materials. Initially use one
central storage location. All materials/equipment are quantity-based; no
individual equipment asset IDs are required.

A release is treated as consumed, not borrowed.

### 7.2 `MATERIALS_MASTER` fields

-   Material ID (automatic primary key)
-   Material Name
-   Category
-   Unit of Measurement (UOM)
-   Beginning Stock / opening balance
-   Minimum Stock
-   Current Usable Stock (calculated)
-   Damaged Stock (calculated)
-   Stock Status (calculated)
-   Location ID
-   Remarks
-   Created/Updated metadata

Prefer recording the opening balance as an auditable opening-balance
transaction, while presenting it in the master view as Beginning Stock.

### 7.3 Material categories

Initial categories:

-   Consumables
-   Electronic Components
-   Tools
-   Equipment
-   Accessories
-   Other

Registered users may add or maintain categories under the master-data
rules. Historical category references must remain understandable after
deactivation.

### 7.4 Materials transaction log

Recommended `MATERIALS_TRANSACTION_LOG` fields:

-   Transaction Reference
-   Line ID
-   Date
-   Material ID
-   Transaction Type
-   Quantity
-   Stock Bucket (Usable/Damaged, where applicable)
-   Reference Number (system reference; external reference optional)
-   Received From / Released To
-   Processed By
-   Remarks
-   System Timestamp

Supported transactions:

-   Receiving
-   Releasing
-   Good-condition returns
-   Damaged returns
-   Recording newly damaged stock
-   Damaged stock disposal
-   Stock adjustments
-   Opening balances

### 7.5 Stock calculations and rules

Usable stock:

`Beginning Usable Stock + Receipts + Good Returns + Positive Usable Adjustments - Releases - Transfers to Damaged - Negative Usable Adjustments`

Damaged stock:

`Beginning Damaged Stock + Damaged Returns + Newly Damaged Quantities + Positive Damaged Adjustments - Disposal - Negative Damaged Adjustments`

Rules:

-   Damaged stock never counts as usable.
-   When usable stock in storage becomes damaged, transfer it
    immediately from usable to damaged.
-   A part taken off a Leanbot is newly damaged stock. It was on the
    kit, so it is not a transfer out of usable stock. The new part
    installed by `Replaced` or `Added` is a release from usable stock.
    See section 5.2.
-   Disposal deducts from damaged stock.
-   Good-condition returns increase usable stock.
-   Damaged returns increase damaged stock.
-   Block negative stock.
-   Block any stock-out exceeding the applicable balance.
-   Adjustments require a reason and user identification.
-   All registered users may submit adjustments and post immediately
    after validation.
-   Every material has one fixed UOM. All transactions use that UOM.
-   UOM values come from an approved dropdown list.
-   Bulk materials transactions are all-or-nothing.

### 7.6 Low-stock logic

Compare minimum stock against usable stock only.

  Usable stock                          Status
  ------------------------------------- --------------
  Above minimum                         Normal
  Equal to minimum                      Low Stock
  Below minimum but greater than zero   Low Stock
  Zero                                  Out of Stock

Damaged quantities are excluded. Dashboard separates Low Stock and Out
of Stock and displays Material ID, name, usable stock, minimum stock and
damaged quantity.

## 8. User management and permissions

### 8.1 User IDs

Generate automatic IDs:

-   `USR-0001`
-   `USR-0002`
-   `USR-0003`

Display names in dropdowns while storing the corresponding User ID in
records.

Suggested `USER_MASTER` fields:

-   User ID
-   Display Name
-   Access Level / Role
-   Active/Inactive
-   Created Date
-   Created By
-   Updated Date
-   Updated By

Historical records retain the originally recorded name/ID even if a user
is renamed or deactivated.

### 8.2 User attribution and authentication

The user selected manual name selection in each input form. Every form
requires `Processed By` from `USER_MASTER`.

**Important security limitation:** Selecting a name from a dropdown is
attribution, not authentication. It does not prove who is operating the
system. Administrator access and sensitive functions must be protected
separately using an appropriate Google-account-based authorization model
or another secure mechanism. Do not rely on a selectable name or shared
PIN as strong identity verification.

### 8.3 Permissions selected

-   General users can participate in inspections and routine
    transactions.
-   Administrators manage system settings and designated administrator
    functions.
-   All registered users may add and edit master data.
-   All registered users may submit sensitive master-data changes and
    approve requests, including their own, under the selected flexible
    policy.
-   All registered users may create and restore backups.
-   All registered users may submit stock adjustments with mandatory
    reasons.
-   Routine transactions post immediately after validation; no admin
    approval.
-   Unknown Leanbot serials require registration/review rather than
    automatic creation.

Because users selected broad access to master data and user accounts,
the implementation must prevent accidental or malicious privilege
escalation. Before production, establish which functions require
separate authenticated administrator authorization. Preserve the chosen
user workflow where possible, but do not make role escalation
self-service without a secure control.

## 9. Corrections and cancellations

### 9.1 Corrections

-   Users may correct their own recent transactions within 24 hours.
-   After 24 hours, only an administrator may process a correction
    request.
-   Original transaction is never silently overwritten or deleted.
-   Store correction as a traceable change with original values,
    corrected values, user and timestamp.
-   The 24-hour period is measured from original system submission
    timestamp.

### 9.2 Cancellations

-   Users may cancel their own transactions within 24 hours.
-   System checks whether reversal is safe.
-   If safe, reverse inventory effect automatically.
-   Original record remains marked Cancelled.
-   Record canceller, date/time, reversal and optional reason.
-   A transaction cannot be cancelled twice.
-   Bulk transactions are cancelled as a whole.
-   If downstream transactions make reversal unsafe, block automatic
    cancellation and require administrator review.
-   After 24 hours, cancellation requires administrator intervention.
-   Cancellation reason is optional.
-   Cancelled transactions are excluded from operational monthly report
    totals but remain in audit history.

Prevent inconsistent overlapping correction/cancellation actions. A
corrected transaction may subsequently be cancelled only through a
clearly defined reversal of its current effective state.

## 10. Master-data governance

### 10.1 Kit Types and Versions

-   Import existing kit types and versions.
-   Allow administrators to add, rename and deactivate kit types and
    versions.
-   Link each Kit Type + Version combination to its applicable component
    checklist.
-   When a version is deactivated, block new registrations using it.
-   Existing Leanbots using it remain valid and can still be inspected
    and moved.
-   Preserve historical references.

### 10.2 Master data access and changes

All registered users can add and modify master data, including:

-   Kit Types and Versions
-   Components and checklist configurations
-   Locations
-   Business Partners
-   Material Categories
-   Units of Measurement
-   User Accounts

Routine additions take effect immediately. Earlier planning selected
approval for sensitive changes, but the later explicit choice of direct
correction by any registered user overrides that approval requirement.
Therefore, changes take effect immediately and are fully logged.

### 10.3 Deletion, deactivation and correction

-   No permanent deletion of master records.
-   Records may be deactivated or archived.
-   Authorized users can reactivate archived records.
-   Inactive records are hidden from new-registration/new-assignment
    dropdowns.
-   Existing Leanbots can still complete necessary returns, transfers,
    repairs and other operational transactions involving inactive
    records.
-   Exact duplicate names/keys are blocked.
-   Similar names trigger warnings.
-   A legitimate variation can proceed with an override event logged.
-   Every change records field, old value, new value, user ID/name,
    date/time and optional reason.
-   Change reason is optional.
-   Store history in `MASTER_DATA_CHANGE_LOG`.
-   Do not make audit logs editable through normal forms.

## 11. Input interfaces and menus

Support both sheet-based bulk forms and pop-up individual forms.

Suggested input sheets:

-   `LEANBOT_INPUT`
-   `LEANBOT_CHECKING_INPUT`
-   `LEANBOT_MOVEMENT_INPUT`
-   `MATERIALS_INPUT`

Suggested custom menu:

-   Register Leanbot
-   Leanbot Checking
-   Leanbot Movement
-   Materials Transactions
-   Transaction History
-   Master Data
-   Dashboard
-   Generate Monthly Report
-   Backup and Restore
-   System Settings

Forms must validate all required fields and dropdown relationships
before posting.

## 12. Automated views

Suggested protected views:

-   `LEANBOT_INVENTORY_VIEW`
-   `MATERIALS_INVENTORY_VIEW`
-   `LEANBOT_DEFECTIVES_VIEW`
-   `LEANBOT_DEPLOYMENT_VIEW`
-   `LOW_STOCK_VIEW`
-   `OUT_OF_STOCK_VIEW`
-   `PENDING_SERIAL_REVIEW`
-   `TRANSACTION_HISTORY_VIEW`

These are calculated outputs. Users must not manually edit them.

## 13. Dashboard

Seven sections:

1.  **Leanbot Summary:** total registered Leanbots, by Kit Type and
    Version.
2.  **Deployability:** Deployable, Not Deployable, Already Deployed.
3.  **Current Status:** In Storage, Deployed, Borrowed, Under Repair,
    Retired.
4.  **Condition Summary:** Functional, Defective, Incomplete.
5.  **Location Summary:** Leanbots by assigned school, business
    partner, and physical location. These are three separate facts.
6.  **Materials Summary:** total material types, low-stock items,
    out-of-stock items and damaged quantities.
7.  **Alerts:** unknown serial numbers and low-stock materials.

Advanced filters:

-   Kit Type
-   Version
-   Physical Location
-   Assigned School
-   Assigned Business Partner
-   Date Range
-   Overall Condition
-   Deployability
-   Current Status

Dashboard defaults to current inventory. Date filters apply to relevant
transaction/inspection data; historical snapshots are reported
separately. No Recent Activities section was selected.

## 14. Monthly reports

### 14.1 Contents

Leanbot metrics:

-   Total Leanbots by Kit Type and Version
-   Deployability categories
-   Current Status categories
-   Functional vs Defective
-   Deliveries per school/business partner
-   Borrowed and returned Leanbots
-   Component-level defects and missing components
-   Repaired and still-under-maintenance Leanbots

Materials metrics:

-   Beginning and ending stock
-   Materials received and released
-   Low-stock and out-of-stock materials
-   Monthly inventory comparison

Do not sum unlike UOM quantities into a misleading aggregate.

### 14.2 Charts

-   Line chart: Functional vs Defective Leanbots.
-   Line chart: monthly materials inventory, per material or selected
    material.

### 14.3 Schedule and delivery

-   Automatic generation at 11:59 PM on the last calendar day of each
    month.
-   Time zone: `Asia/Manila`.
-   Google Apps Script triggers may not execute at the exact minute.
    Implement a time-driven trigger and a recovery/check mechanism that
    ensures the correct month is eventually generated.
-   Retry on failure.
-   Notify designated users if all retry attempts fail.
-   Administrator can manually generate a selected month.
-   Avoid duplicate monthly reports.
-   Save permanent snapshots.
-   Corrected/regenerated reports must be saved separately; never
    overwrite the original.
-   Record report generation timestamp.
-   Output Google Sheets snapshot. The site offers the monthly report as a downloadable CSV (DEC-2026-12-09-010). No PDF is added.
-   Cancelled transactions excluded from operational report totals but
    retained in audit history.

### 14.4 Suggested report sheets

-   `MONTHLY_REPORT`
-   `MONTHLY_SNAPSHOT`
-   `REPORT_HISTORY`

## 15. Transaction search and export

### 15.1 Advanced search

Search/filter by:

-   Transaction Type
-   User
-   Location
-   Business Partner
-   Transaction Status
-   Date Range
-   Transaction Reference Number

Results should include relevant transaction details, Serial Number or
Material ID, quantities, remarks and processing date.

Users may view transaction history without directly editing transaction
logs.

### 15.2 Export decisions

  Data                        Excel export   PDF export          Print
  ------------------------- -------------- ------------ --------------
  Transaction History                  Yes           No   Not selected
  All Master Data                      Yes           No   Not selected
  Inspection History                    No           No             No
  Materials Stock Reports               No           No             No

Master data export should include active and inactive records, preserve
IDs and include relevant statuses. Export to a workbook with separate
sheets for:

-   Leanbot Master
-   Materials Master
-   Location Master
-   Business Partner Master
-   Component Master
-   Kit Type Master
-   Version Master
-   Material Category Master
-   UOM Master
-   User Master
-   Other system-managed master lists

Record export date/time and requesting user.

Transaction export includes only filtered results and generates an
`.xlsx` file.

Inspection history and materials stock reports are viewable inside the
system only. No export or print function for these reports.

## 16. Backup and recovery

Selected policy:

-   Manual backup only; no scheduled automatic backup.
-   Store backup files in a designated Google Drive folder.
-   Keep every backup permanently; no automatic deletion.
-   No backup integrity verification.
-   All registered users may create and restore backups.
-   Before restoration, create a safety backup of the current database.
-   Display a clear warning before restoration.
-   Record backup creation and restoration history.

Backup should include master records, transaction logs, inspections,
component details, configurations, snapshots and audit logs. Ensure that
restoration can recover all necessary data and system configuration. Do
not claim a backup is valid merely because a file exists; the user
explicitly chose no verification, so communicate that risk.

## 17. Availability and concurrency

-   No maintenance mode; system remains accessible.
-   Support simultaneous users.
-   Use Apps Script locking for critical sections.
-   Generate IDs safely and uniquely.
-   Recheck stock balances immediately before posting.
-   Prevent duplicate submissions.
-   Prevent negative stock.
-   Ensure bulk transactions are all-or-nothing.
-   Record actual submission timestamp and user ID.
-   Display clear success or error messages.

## 18. System audit and configuration sheets

Suggested sheets:

-   `AUDIT_LOG`
-   `MASTER_DATA_CHANGE_LOG`
-   `SYSTEM_CONFIG`
-   `DROPDOWN_OPTIONS`
-   `REPORT_HISTORY`
-   `MONTHLY_SNAPSHOT`
-   `BACKUP_HISTORY`

`DROPDOWN_OPTIONS` holds only the closed lists named in sections 4.2,
4.3, 5.2, 6.1, 7.4, and 7.6. Locations, schools, business partners, kit
types, versions, units, and users live on their own lists.
`Active/Inactive` is the section 10.3 flag on a master row. It is not
an inventory status list.

Audit information includes user, date/time, action, affected record,
previous/new values and optional reason.

## 19. Proposed complete sheet inventory

### Master data

-   `LEANBOT_MASTER`
-   `MATERIALS_MASTER`
-   `COMPONENT_MASTER`
-   `LOCATION_MASTER`
-   `PARTNER_MASTER`
-   `USER_MASTER`
-   `KIT_TYPE_MASTER`
-   `VERSION_MASTER`
-   `KIT_COMPONENT_CONFIG`
-   `MATERIAL_CATEGORY_MASTER`
-   `UOM_MASTER`

### Transaction database

-   `LEANBOT_MOVEMENT_LOG`
-   `LEANBOT_INSPECTION_LOG`
-   `INSPECTION_COMPONENT_DETAILS`
-   `LEANBOT_REPAIR_LOG`
-   `MATERIALS_TRANSACTION_LOG`
-   `AUDIT_LOG`
-   `MASTER_DATA_CHANGE_LOG`

### Input interfaces

-   `LEANBOT_INPUT`
-   `LEANBOT_CHECKING_INPUT`
-   `LEANBOT_MOVEMENT_INPUT`
-   `MATERIALS_INPUT`

### Automated views

-   `LEANBOT_INVENTORY_VIEW`
-   `MATERIALS_INVENTORY_VIEW`
-   `LEANBOT_DEFECTIVES_VIEW`
-   `LEANBOT_DEPLOYMENT_VIEW`
-   `LOW_STOCK_VIEW`
-   `OUT_OF_STOCK_VIEW`
-   `PENDING_SERIAL_REVIEW`
-   `TRANSACTION_HISTORY_VIEW`

### Reports

-   `DASHBOARD`
-   `MONTHLY_REPORT`
-   `MONTHLY_SNAPSHOT`
-   `REPORT_HISTORY`

### System

-   `SYSTEM_CONFIG`
-   `DROPDOWN_OPTIONS`
-   `BACKUP_HISTORY`

Avoid duplicate sheets where one log can safely support multiple views.
The final implementation may refine this inventory while preserving all
agreed capabilities.

## 20. Development principles and acceptance requirements

1.  Leanbot Serial Number is the primary key.
2.  One central database is the source of truth.
3.  Every transaction is traceable.
4.  Inventory balances are calculated from transaction history.
5.  Negative materials stock is impossible.
6.  Damaged materials are excluded from usable stock.
7.  Inspection history is permanent.
8.  Incomplete inspections do not overwrite completed results.
9.  Unknown serials require review.
10. Concurrent submissions cannot create duplicate IDs or incorrect
    balances.
11. Master records cannot be permanently deleted.
12. Corrections and cancellations preserve original history.
13. Monthly snapshots are permanent.
14. Original source Excel files remain untouched.
15. Automated views are protected from direct editing.
16. All input forms validate before posting.
17. Bulk transactions are all-or-nothing.
18. User attribution and actual authentication are treated as separate
    concerns.
19. Reports, exports, backup and restore must follow the selected
    permissions.
20. The system must be tested with sample data before historical
    migration.

## 21. Implementation sequence

1.  Approve this blueprint and resolve security details.
2.  Create Google Sheets structure and master tables.
3.  Implement IDs, validation, transaction processing and audit logging.
4.  Implement Leanbot registration, inspection, movement and repair
    modules.
5.  Implement materials transactions and stock calculations.
6.  Implement dashboard and automated views.
7.  Implement monthly reports, snapshots and retry/recovery.
8.  Implement Excel exports, manual backup and restoration.
9.  Test all workflows, concurrency, correction/cancellation and
    recovery.
10. Migrate historical records and reconcile results.

**Migration must not begin until the new system passes testing with
sample Leanbot registrations, inspections, movements and materials
transactions.**
