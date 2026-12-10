# Session 2026-12-10 wide rows push to test

## Objective

Push the wide repair-row source to the test project and deploy the web app that already belongs to it.

## Work Done

- `apps-script/.clasp.json` was set to DHPC_System_Test (`1S5_9lIQiAGtuhGMQzmIg4HGpu-xzvqlecGpKeL2Tc46ByUbEedVY9Sny`) immediately before the push, then restored to the locked live project (`1cdrSbzKN-ZByKOGjESUstH0U3X_bTX2lsVW3QMOAkNNbO6zb-D_kp5lk`).
- `clasp push --force` sent 11 files. The test spreadsheet was not opened.
- The existing test web app `AKfycbxboKbDq07NMvgMrvUbQ6DQGgA88X1PRIKVC5N1RDtRI8D1nyE7ua8Z9CVs_IILhb9o7w` is now version 12. The live project was not pushed and its web app was not deployed.

## Decisions Made

None. DEC-2026-12-09-007 stays the live project.

## Related Notes

- [[Hub]]
- [[Session 2026-12-10 wide repair rows]]
- `.cursor/rules/clasp-targets.mdc`
