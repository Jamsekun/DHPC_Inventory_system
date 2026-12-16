# Session 2026-12-16 component buckets and location pie

## Objective

Give components a usable quantity and a damaged quantity, keep a free-text location on components, filter Leanbots by acquisition date and current physical location in Advanced view, and replace the repairs-opened chart with a pie of deployed Leanbots by location.

## Work Done

- A component row that already has a numeric Usable uses that as usable stock. Damaged is its own number. On Hand stays and mirrors Usable. A blank Usable still uses On Hand, so a sheet that has not been backfilled keeps the old count. Replaced decreases usable and increases damaged only after the checking upload is ticked: "I acknowledge that these replaced components are marked as damaged." Added decreases usable only. Fixed does not change stock. A blank usable quantity blocks the repair until an opening usable quantity has been posted. The repair page does not accept that opening number.
- Mark damaged moves the same quantity from usable to damaged and writes one log line. Dispose decreases damaged only. A count correction names Usable or Damaged. Correct both buckets, and two quantity rows in one component file, are one post: if either line would go below zero, nothing is written. The Leanbot repair record is not rewritten. Location is free text on the component, shared by both buckets. Create in the component file can set it. A later quantity row leaves it. Set location on the card overwrites it and writes no stock log line.
- Materials Location ID is unchanged. Section 7.2 still requires a LOCATION_MASTER storage place, so materials did not become free text.
- Advanced view shows an acquisition date range and one current physical location, including No location. Switching back to Simple view clears those two and keeps Year arrived. In Advanced, Year arrived is hidden and does not filter. A start date alone means that day and after. An end date alone means that day and before. Both ends are inclusive. An empty range shows every year.
- The overview pie counts Leanbots that have a school, grouped by current physical location. A unit at the office still counts at the office. A unit with no school is omitted. The eight highest counts are named slices. A tie for the last included count includes every location with that count. The rest is one slice named Other. A blank place is No location. Inventory filters do not change the pie.
- `site/templates/component-stock-template.xlsx` was regenerated. The Google Sheet was not opened. Apps Script was not pushed. GitHub Pages was not published.

This work treats DEC-2026-12-14-001 as superseded for component stock: that decision still says one On Hand, and Replaced or Added decreases On Hand. The decision text was left unchanged.

## Decisions Made

None. Completing this work is not a lock.

## Related Notes

- [[Hub]]
- [[Session Index]]
- [[Decision Log]] DEC-2026-12-14-001
- DEC-2026-12-11-001
- DEC-2026-12-09-009
