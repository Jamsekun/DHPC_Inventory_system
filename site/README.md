# Pages

`index.html` is a static dashboard for inventory and Leanbot repairs. It is not published and it is not connected to a spreadsheet.

Cards, tables, charts, and the one-line summaries all read `js/data.js`. That file is sample data. The ids start with `SAMPLE-`. They are not serial numbers and they are not the inventory record.

To change what the page shows, edit `js/data.js` only:

- `inventory` rows: `id`, `name`, `category`, `qty`, `reorder`, `priorQty`
- A row is Out when `qty` is 0, Low when `qty` is at or below `reorder`, otherwise In stock
- `priorQty` is last month's quantity. It feeds the Total items and Low stock trend lines
- `repairs` rows: `unitId`, `issue`, `dateIn`, `dateClosed`, `status`, `technician`, `notes`
- `status` is `Pending`, `In progress`, `Fixed`, or `Unrepairable`
- Dates are `YYYY-MM-DD`. Leave `dateClosed` empty while the repair is open
- `sample: true` treats the latest date in the file as "this month". Set `sample` to `false` when the dates are live

Styles live in `css/styles.css`. Page behavior is `js/app.js`. Charts are `js/charts.js` (Chart.js 4.4.6 and Lucide 0.511.0 from the CDN).

The movement forms, the summary shell, and the monthly shell were removed in this build after an explicit direction. Nothing on this page posts. The Google Sheet remains the only inventory record. A later message must name the spreadsheet and an Apps Script web app URL before the page can read or write the sheet. GitHub Pages publishes this folder as static files.
