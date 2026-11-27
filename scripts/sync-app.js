/**
 * Copies the built library (dist/resources/bizd) into an app's offline folder
 * (<app webapp>/libs/bizd-daterange/bizd), which the app's index.html uses when
 * window.OFFLINE_MODE is true.
 *
 *   npm run build && node scripts/sync-app.js <path to the app's webapp folder>
 *   npm run sync:app      # = ../Biz-Service-App/webapp
 */
"use strict";

const fs = require("fs");
const path = require("path");

const from = path.resolve(__dirname, "..", "dist", "resources", "bizd");
const appWebapp = process.argv[2];
if (!appWebapp) {
    console.error("Usage: node scripts/sync-app.js <path to the app's webapp folder>");
    process.exit(1);
}
const to = path.resolve(appWebapp, "libs", "bizd-daterange", "bizd");

if (!fs.existsSync(from)) {
    console.error("Nothing to copy: " + from + " does not exist. Run `npm run build` first.");
    process.exit(1);
}

fs.rmSync(to, { recursive: true, force: true });
fs.mkdirSync(path.dirname(to), { recursive: true });
fs.cpSync(from, to, {
    recursive: true,
    // keep the copy lean: no debug sources or source maps
    filter: (src) => !/-dbg\.js$|\.map$/.test(src)
});

console.log("Copied " + path.relative(process.cwd(), from) + " -> " + path.relative(process.cwd(), to));
