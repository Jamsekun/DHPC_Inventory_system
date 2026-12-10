# Session 2026-12-09 master dropdowns

## Objective

Make the transaction form's closed master fields dropdowns, and record that in the delivery plans.

## Work Done

- Register, movement, and repair forms in `site/index.html` use dropdowns for kit type, version, physical location, assigned school, and assigned business partner. Version shows V1, V2, and V3 after a kit type is chosen. Visit location uses the location list. Leased take-out storage lists the four DHPC places.
- The choices are the Plan 01 Phase C seed: Standard Kit, Advanced kit, and IoT kit; Black Box A, Black Box B, Brown Box A, and James room; the 22 schools; and the four business partners.
- Plan 01 Phase C, Plan 02 Phases C and E, and [[Hub]] now say those fields are dropdowns.
- Checked the register form in the browser. Kit Type lists the three kits. After Standard Kit, Version lists V1, V2, and V3. Physical Location has 26 names. Assigned School has 22. Assigned Business Partner has the four partners.

## Decisions Made

None.

## Mistakes / Problems

None.

## Solutions

None.

## Next Actions

None for this form. Publishing GitHub Pages still waits for an explicit yes.

## Related Notes

- [[Plan 01 Live sheet foundation]]
- [[Plan 02 Leanbot operations]]
- [[Hub]]
- [[Session Index]]
