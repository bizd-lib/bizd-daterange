/**
 * bizd.daterange.DatePeriodPicker — date / period filter as one XML tag.
 *
 * A read-only field that opens a two-panel popup: quick presets (Today, This Week,
 * This Month, ... Last Year) on the left, a range calendar on the right, and
 * Clear / Cancel / Apply in the footer. Optional quick chips under the field.
 *
 * ── Usage ────────────────────────────────────────────────────────────────
 *   <mvc:View ... xmlns:dr="bizd.daterange">
 *       <m:Label text="Date" labelFor="datePicker"/>
 *       <dr:DatePeriodPicker id="datePicker"/>
 *
 *   var oPicker = this.byId("datePicker");
 *   oPicker.getRange();      // { from: "2026-11-01", to: "2026-11-30" }  in valueFormat ("" when empty)
 *   oPicker.getISORange();   // { from: "2026-11-01", to: "2026-11-30" }
 *   oPicker.isEmpty();       // true → no date filter
 *   oPicker.clear(); oPicker.setPreset("LASTMONTH"); oPicker.setRange(oFrom, oTo); oPicker.open();
 *
 *   <dr:DatePeriodPicker change=".onDateChange"/>
 *   onDateChange: function (oEvent) {
 *       oEvent.getParameter("from"); oEvent.getParameter("to");      // Date | null
 *       oEvent.getParameter("preset"); oEvent.getParameter("text");
 *   }
 *
 * ── Properties ───────────────────────────────────────────────────────────
 *   width          CSSSize   default "100%"
 *   initialPreset  string    preset applied on creation, e.g. "THISMONTH" (no change event)
 *   presets        string[]  presets offered in the popup, default all (DatePeriodPicker.PRESET_KEYS)
 *   displayFormat  string    format shown in the field, default "MM/dd/yyyy"
 *   valueFormat    string    format returned by getRange(), default "yyyy-MM-dd"
 *                            e.g. displayFormat="dd, MMM yyyy" valueFormat="MM/dd/yyyy"
 *   pattern        string    older name for displayFormat (still works)
 *   placeholder    string    default "Any date — pick a period or a date"
 *   showChips      boolean   default false — quick chips under the field
 *   chipPresets    string[]  chips shown when showChips="true"
 *
 * In XML, string[] properties take a comma list: presets="TODAY,THISWEEK,THISMONTH"
 * Full guide: README.md of the @bizd/daterange package
 */
sap.ui.define([
    "./library",
    "sap/ui/core/Control",
    "sap/ui/core/Lib",
    "sap/m/Input",
    "sap/m/HBox",
    "./DatePeriodPickerEngine"
], function (library, Control, Lib, Input, HBox, Engine) {
    "use strict";

    var DatePeriodPicker = Control.extend("bizd.daterange.DatePeriodPicker", {
        metadata: {
            library: "bizd.daterange",
            properties: {
                width:         { type: "sap.ui.core.CSSSize", defaultValue: "100%" },
                initialPreset: { type: "string",   defaultValue: "" },
                presets:       { type: "string[]", defaultValue: null },
                displayFormat: { type: "string",   defaultValue: "" },
                valueFormat:   { type: "string",   defaultValue: "yyyy-MM-dd" },
                pattern:       { type: "string",   defaultValue: "MM/dd/yyyy" },
                placeholder:   { type: "string",   defaultValue: "" },
                showChips:     { type: "boolean",  defaultValue: false },
                chipPresets:   { type: "string[]", defaultValue: null }
            },
            aggregations: {
                _input: { type: "sap.m.Input", multiple: false, visibility: "hidden" },
                _chips: { type: "sap.m.HBox",  multiple: false, visibility: "hidden" }
            },
            events: {
                /** Fired after every date change (Apply, Clear, chip, setPreset / setRange / clear). */
                change: {
                    parameters: {
                        preset: { type: "string" },
                        from:   { type: "object" },
                        to:     { type: "object" },
                        text:   { type: "string" }
                    }
                }
            }
        },

        renderer: {
            apiVersion: 2,
            render: function (oRm, oControl) {
                oRm.openStart("div", oControl);
                oRm.class("bizDatePeriodPicker");
                oRm.style("width", oControl.getWidth());
                oRm.openEnd();
                oRm.renderControl(oControl.getAggregation("_input"));
                if (oControl.getShowChips()) {
                    oRm.renderControl(oControl.getAggregation("_chips"));
                }
                oRm.close("div");
            }
        },

        init: function () {
            this.setAggregation("_input", new Input(this.getId() + "-input", { width: "100%" }));
            this.setAggregation("_chips", new HBox(this.getId() + "-chips"));
        },

        // Set up the field before the first render (settings from XML are applied by now)
        onBeforeRendering: function () {
            this._getEngine();
        },

        exit: function () {
            if (this._oEngine) {
                this._oEngine.destroy();
                this._oEngine = null;
            }
        },

        // A <Label labelFor="..."> on this control points at the inner field
        getIdForLabel: function () {
            return this.getAggregation("_input").getIdForLabel();
        },

        // ── Public API ────────────────────────────────────────────────────────
        /** @returns {{preset: string, from: Date|null, to: Date|null, text: string}} */
        getValue:    function () { return this._getEngine().getValue(); },
        /** @returns {{from: string, to: string}} formatted with valueFormat (default "yyyy-MM-dd"), "" when empty */
        getRange:    function () { return this._getEngine().getRange(); },
        /** @returns {{from: string, to: string}} as "yyyy-MM-dd", "" when empty */
        getISORange: function () { return this._getEngine().getISORange(); },
        /** @returns {boolean} true when no date is chosen */
        isEmpty:     function () { return this._getEngine().isEmpty(); },
        setPreset:   function (sPreset) { this._getEngine().setPreset(sPreset); return this; },
        setRange:    function (oFrom, oTo) { this._getEngine().setRange(oFrom, oTo); return this; },
        clear:       function () { this._getEngine().clear(); return this; },
        open:        function () { this._getEngine().open(); return this; },

        // ── Settings that shape the popup / chips: rebuild, keep the current date ──
        setPresets:     function (a) { return this._setAndRebuild("presets", a); },
        setPattern:       function (s) { return this._setAndRebuild("pattern", s); },
        setDisplayFormat: function (s) { return this._setAndRebuild("displayFormat", s); },
        setValueFormat:   function (s) { return this._setAndRebuild("valueFormat", s); },
        setShowChips:   function (b) { return this._setAndRebuild("showChips", !!b); },
        setChipPresets: function (a) { return this._setAndRebuild("chipPresets", a); },
        setPlaceholder: function (s) {
            this.setProperty("placeholder", s, true);
            this.getAggregation("_input").setPlaceholder(
                s || Lib.getResourceBundleFor("bizd.daterange").getText("DPP_PLACEHOLDER"));
            return this;
        },
        setInitialPreset: function (s) {
            this.setProperty("initialPreset", s, true);
            if (this._oEngine && s && this._oEngine.isEmpty()) {
                this._oEngine.setPreset(s, true);
            }
            return this;
        },

        _setAndRebuild: function (sName, vValue) {
            // showChips changes the DOM → re-render; the others only rebuild the popup
            this.setProperty(sName, vValue, sName !== "showChips");
            if (this._oEngine) {
                var oValue = this._oEngine.getValue();
                this._oEngine.destroy();
                this._oEngine = null;
                this._getEngine(oValue.from ? oValue : null);
            }
            return this;
        },

        _getEngine: function (oKeepValue) {
            if (this._oEngine) return this._oEngine;

            var oInitial = oKeepValue
                ? (oKeepValue.preset ? { preset: oKeepValue.preset } : { from: oKeepValue.from, to: oKeepValue.to })
                : (this.getInitialPreset() ? { preset: this.getInitialPreset() } : null);

            this._oEngine = Engine.create({
                input:       this.getAggregation("_input"),
                chips:       this.getShowChips() ? this.getAggregation("_chips") : null,
                presets:     this.getPresets() || undefined,
                chipPresets: this.getChipPresets() || undefined,
                pattern:       this.getPattern(),
                displayFormat: this.getDisplayFormat() || undefined,
                valueFormat:   this.getValueFormat() || undefined,
                placeholder: this.getPlaceholder() || undefined,
                value:       oInitial,
                change:      function (oValue) { this.fireChange(oValue); }.bind(this)
            });
            return this._oEngine;
        }
    });

    /** First and last day of a preset, e.g. DatePeriodPicker.resolvePreset("THISMONTH") → { from, to } */
    DatePeriodPicker.resolvePreset = Engine.resolvePreset;

    /** All preset keys: TODAY, YESTERDAY, THISWEEK, LASTWEEK, THISMONTH, LASTMONTH, THISQUARTER, LASTQUARTER, THISYEAR, LASTYEAR */
    DatePeriodPicker.PRESET_KEYS = Engine.PRESET_KEYS;

    return DatePeriodPicker;
});
