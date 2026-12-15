# Session 2026-12-15 post refresh publish

## Objective

Push the current Apps Script to the test project and the locked live project, deploy each existing web app, and publish GitHub Pages with the post-refresh read.

## Work Done

- `apps-script/.clasp.json` named DHPC_System_Test. `clasp push --force` sent 11 files. The existing test web app `AKfycbxboKb...` is version 25. A GET returns ok and lists the posting actions.
- `apps-script/.clasp.json` then named the locked live project. `clasp push --force` sent 11 files. The existing live web app `AKfycbx-bYbLa...` is version 13. A GET returns ok and lists the same actions.
- The other live deployment, version 4, was left as it is.
- GitHub Pages publishes from the push to `main` that re-reads the sheet after a finished post.

## Decisions Made

None added.

## Related Notes

- [[Hub]]
- [[Session 2026-12-15 post refresh]]
- DEC-2026-12-09-006
- DEC-2026-12-09-007
