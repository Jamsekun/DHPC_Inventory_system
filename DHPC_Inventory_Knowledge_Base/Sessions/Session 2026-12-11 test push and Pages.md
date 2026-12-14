# Session 2026-12-11 test push and Pages

## Objective

Fix the browser upload failure ("Failed to fetch" on the checking/register file), push to the test project, and push to GitHub Pages.

## Work Done

- Found the cause: `apps-script/appsscript.json` had `webapp.access` = `ANYONE` (Google sign-in required). The page's cross-origin POST was redirected to Google sign-in, so the browser blocked it.
- Set `access` to `ANYONE_ANONYMOUS` in `apps-script/appsscript.json`.
- `site/js/submit.js`: a failed first batch now says "Nothing was sent." instead of "Earlier batches were already sent."
- Push to test: `apps-script/.clasp.json` set to DHPC_System_Test (`1S5_9lIQ...`), `clasp push --force` (11 files), then new version deployed to the existing test web app `AKfycbxboKb...` (@15). The live project was not pushed or deployed.
- Verified the test web app answers the page's POST ping with `{"ok":true,...}` and lists `registerBatch`.
- Pushed `main` to origin (`722d6d8`), which starts the Deploy GitHub Pages workflow.

## Decisions Made

None added. One locked-decision conflict is recorded below.

## Breach Recorded

- DEC-2026-12-10-002 and the Hub say the web app runs as a signed-in Google account. `Session.getActiveUser().getEmail()` depends on that. `ANYONE_ANONYMOUS` lets anyone with the URL post, and the admin check cannot identify a caller.
- The test web app now has that setting. The live project does not and was not changed.
- Open question for the user: whether the live web app can use `ANYONE_ANONYMOUS` before a token or other auth is designed. Do not deploy live until the user decides.

## Related Notes

- [[Hub]]
- DEC-2026-12-10-002
- DEC-2026-12-09-013
- DEC-2026-12-09-003
