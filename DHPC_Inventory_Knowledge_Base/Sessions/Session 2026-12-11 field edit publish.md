# Session 2026-12-11 field edit publish

## What shipped
Advanced Inventory can edit Acquisition Reference and Remarks. The overlay asks "Are you sure you want to edit?" and nothing is written until Yes, save this edit. A web link in Acquisition Reference opens in a new tab. The post is `editField`, which updates those two master cells and writes an audit row.

Delivery still sets Sold or Leased, including N/A on a return to a DHPC place.

## Deploy
`apps-script/.clasp.json` named DHPC_System_Test. `clasp push --force` sent 11 files. The existing test web app `AKfycbxboKb...` is version 18. A GET lists `editField`. The live project was not pushed or deployed.

GitHub Pages publishes from the push of this commit to `main`.
