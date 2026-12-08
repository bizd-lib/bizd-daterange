/**
 * bizd.daterange — SAPUI5 date / period picker library (github.com/bizd-lib/bizd-daterange).
 *
 * Load it from the CDN by mapping the namespace in the app's UI5 bootstrap:
 *
 *     data-sap-ui-resourceroots='{"bizd.daterange": "https://cdn.jsdelivr.net/gh/bizd-lib/bizd-daterange@1.0.0/dist/resources/bizd/daterange"}'
 *
 * then use it in any view with only the XML namespace:
 *
 *     <mvc:View ... xmlns:dr="bizd.daterange">
 *         <dr:DatePeriodPicker id="datePicker"/>
 *
 * Each control requires "./library", so the first control used on a page initialises
 * the library and loads its theme CSS and texts. See README.md.
 */
sap.ui.define([
    "sap/ui/core/Lib",
    "sap/ui/core/library",
    "sap/m/library",
    "sap/ui/unified/library"
], function (Lib) {
    "use strict";

    /**
     * @namespace
     * @alias bizd.daterange
     */
    var thisLib = Lib.init({
        apiVersion: 2,
        name: "bizd.daterange",
        version: "${version}",
        dependencies: ["sap.ui.core", "sap.m", "sap.ui.unified"],
        types: [],
        interfaces: [],
        controls: [
            "bizd.daterange.DatePeriodPicker"
        ],
        elements: []
    });

    return thisLib;
});
