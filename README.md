# bizd-daterange

SAPUI5 date / period picker: **one field** that opens a two-panel popup with quick
presets (Today, This Week, This Month, … Last Year) on the left and a range calendar on
the right, plus Clear / Cancel / Apply.

UI5 library name: **`bizd.daterange`** · control: **`bizd.daterange.DatePeriodPicker`**

---

## Use it in a UI5 app

### 1. Map the library to the CDN (once per app)

In the app's UI5 bootstrap (`index.html`), add `bizd.daterange` to `resourceroots`:

```html
<script id="sap-ui-bootstrap"
    src="https://sapui5.hana.ondemand.com/resources/sap-ui-core.js"
    data-sap-ui-theme="sap_horizon"
    data-sap-ui-resourceroots='{
        "my.app": "./",
        "bizd.daterange": "https://cdn.jsdelivr.net/gh/bizd-lib/bizd-daterange@1.1.1/dist/resources/bizd/daterange"
    }'
    ...></script>
```

The library loads its own JS, CSS and texts from there; no extra `<script>` or `<link>`
tags. Keep the version in the URL (`@1.1.1` = the git tag) so an update never changes an app
until you change the URL.

> `manifest.json` → `sap.ui5.resourceRoots` only accepts **relative** paths, so an online
> URL must go in the bootstrap (or `sap.ui.loader.config({ paths: { "bizd/daterange": "<url>" } })`).

### 2. Use it in any view

```xml
<mvc:View xmlns:mvc="sap.ui.core.mvc" xmlns:m="sap.m" xmlns:dr="bizd.daterange">

    <m:Label text="Date" design="Bold" labelFor="datePicker"/>
    <dr:DatePeriodPicker id="datePicker"/>
```

### 3. Read it in the controller

```js
var oPicker = this.byId("datePicker");

oPicker.getRange();     // { from: "2026-11-01", to: "2026-11-30" }   in valueFormat ("" / "" when empty)
oPicker.getISORange();  // { from: "2026-11-01", to: "2026-11-30" }   always yyyy-MM-dd
oPicker.isEmpty();      // true → no date chosen (= don't filter by date)
oPicker.getValue();     // { preset: "THISMONTH", from: Date, to: Date, text: "This Month (…)" }

oPicker.setPreset("LASTMONTH");
oPicker.setRange(new Date(2026, 10, 3), new Date(2026, 10, 9));
oPicker.clear();
oPicker.open();
```

SAP Business One Service Layer filter example:

```js
var oISO = this.byId("datePicker").getISORange();
if (oISO.from) {
    aFilters.push("DocDate ge '" + oISO.from + "' and DocDate le '" + oISO.to + "'");
}
```

### React to changes

```xml
<dr:DatePeriodPicker id="datePicker" change=".onDateChange"/>
```

```js
onDateChange: function (oEvent) {
    oEvent.getParameter("from");     // Date | null
    oEvent.getParameter("to");       // Date | null
    oEvent.getParameter("preset");   // "THISMONTH", or "" for a custom range
    oEvent.getParameter("text");     // what the field shows
}
```

`change` fires on Apply, Clear, a chip, and `setPreset` / `setRange` / `clear`.

### Properties

| Property        | Type     | Default              | Notes |
|-----------------|----------|----------------------|-------|
| `width`         | CSSSize  | `100%`               | |
| `initialPreset` | string   | —                    | Applied on creation, e.g. `THISMONTH`. No `change` event. |
| `presets`       | string[] | all                  | Presets in the popup. XML: `presets="TODAY,THISWEEK,THISMONTH"` |
| `displayFormat` | string   | `MM/dd/yyyy`         | Format shown in the field. |
| `valueFormat`   | string   | `yyyy-MM-dd`         | Format returned by `getRange()`, e.g. `MM/dd/yyyy`. |
| `pattern`       | string   | `MM/dd/yyyy`         | Older name for `displayFormat` (1.0.0); still works. |
| `placeholder`   | string   | "Any date — pick a period or a date" | |
| `showChips`     | boolean  | `false`              | Quick chips under the field. |
| `chipPresets`   | string[] | Today, This Week, This Month, Last Month, This Year | With `showChips="true"`. |

**Preset keys:** `TODAY`, `YESTERDAY`, `THISWEEK`, `LASTWEEK`, `THISMONTH`, `LASTMONTH`,
`THISQUARTER`, `LASTQUARTER`, `THISYEAR`, `LASTYEAR` (weeks follow the user's locale).

```xml
<dr:DatePeriodPicker id="postingDate"
    initialPreset="THISMONTH"
    presets="TODAY,THISWEEK,THISMONTH,LASTMONTH,THISYEAR"
    displayFormat="dd/MM/yyyy"/>

<!-- Show "10, Jan 2026"; getRange() returns 01/10/2026 -->
<dr:DatePeriodPicker id="docDate"
    displayFormat="dd, MMM yyyy"
    valueFormat="MM/dd/yyyy"/>
```

Helpers: `DatePeriodPicker.resolvePreset("LASTMONTH")` → `{ from: Date, to: Date }`,
`DatePeriodPicker.PRESET_KEYS`.

### Requirements

SAPUI5 / OpenUI5 **1.120+** with `sap.m` and `sap.ui.unified`, theme **sap_horizon**.

---

## Changelog

- **1.1.1**: built-in English texts when `messagebundle.properties` can't be loaded
  (e.g. IIS without a `.properties` MIME type), instead of showing keys like `DPP_TODAY`.
  To serve translations on IIS, add `<mimeMap fileExtension=".properties" mimeType="text/plain; charset=utf-8" />`
  to the site's `web.config` (`system.webServer/staticContent`).
- **1.1.0**: `displayFormat` and `valueFormat` properties (like `sap.m.DatePicker`).
  `pattern` still works as the older name for `displayFormat`.
  **Changed:** `getRange()` now returns `valueFormat`, default `yyyy-MM-dd`
  (1.0.0 returned the display format). Set `valueFormat="MM/dd/yyyy"` to keep the old output.
- **1.0.0**: first release.

## Develop and release (maintainers)

Repository: https://github.com/bizd-lib/bizd-daterange. jsDelivr serves it straight from
the git tags: `https://cdn.jsdelivr.net/gh/bizd-lib/bizd-daterange@<tag>/<path>`.
The built files in `dist/resources/` are committed on purpose, because jsDelivr serves
the repository as it is.

```
src/bizd/daterange/
├── .library                        library descriptor (build generates manifest.json)
├── library.js                      Lib.init
├── DatePeriodPicker.js             the control
├── DatePeriodPickerEngine.js       popup, presets, formatting
├── messagebundle.properties        texts
└── themes/sap_horizon/library.source.less
dist/resources/bizd/daterange/      build output (committed; what the CDN serves)
test/bizd/daterange/DatePeriodPicker.html   demo page
```

```bash
npm install          # once: UI5 tooling
npm start            # demo page with live sources
npm run build        # → dist/resources/bizd/daterange (minified + library-preload.js + CSS)
```

### Release a new version

```bash
npm version patch --no-git-tag-version   # 1.0.0 → 1.0.1 (also: minor / major)
npm run build
git add -A
git commit -m "Release 1.0.1"
git tag 1.0.1
git push && git push --tags
```

jsDelivr picks up the new tag within minutes:
`https://cdn.jsdelivr.net/gh/bizd-lib/bizd-daterange@1.0.1/dist/resources/bizd/daterange/library.js`.
Then, in each app: change the version in the CDN URL and refresh its offline copy:

```bash
node scripts/sync-app.js ../Biz-Service-App/webapp     # or: npm run sync:app
```

> Never move or re-use a released tag: jsDelivr caches tagged versions permanently.
> Always release a new version number instead.
