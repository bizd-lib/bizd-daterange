/**
 * bizd.daterange.DatePeriodPickerEngine — the logic behind bizd.daterange.DatePeriodPicker.
 *
 * Turns any sap.m.Input into the date-period field (read-only field + two-panel popup:
 * quick presets left, range calendar right, Clear / Cancel / Apply) and optionally
 * fills an HBox with quick chips. Most pages should use the control instead:
 *
 *     <dr:DatePeriodPicker id="datePicker"/>
 *
 * Direct use (only when a tag does not fit, e.g. an Input you create in code):
 *
 *     sap.ui.require(["bizd/daterange/DatePeriodPickerEngine"], function (Engine) {
 *         var oEngine = Engine.create({ input: oInput, chips: oHBox, change: fnChange });
 *         oEngine.getRange();   // { from: "2026-11-01", to: "2026-11-30" }
 *     });
 *
 * Options: input (required), chips, presets, chipPresets, placeholder,
 *          displayFormat (field text, default "MM/dd/yyyy"; `pattern` is the older name),
 *          valueFormat (getRange() output, default "yyyy-MM-dd"),
 *          value ({ preset } or { from, to }), change(fn)
 * Methods: getValue, getRange, getISORange, isEmpty, setPreset, setRange, clear, open, destroy
 */
sap.ui.define([
    "sap/ui/base/Object",
    "sap/ui/core/Lib",
    "sap/ui/model/json/JSONModel",
    "sap/ui/core/format/DateFormat",
    "sap/m/DynamicDateRange",
    "sap/m/Popover",
    "sap/m/HBox",
    "sap/m/VBox",
    "sap/m/Text",
    "sap/m/List",
    "sap/m/StandardListItem",
    "sap/m/Toolbar",
    "sap/m/ToolbarSpacer",
    "sap/m/Button",
    "sap/m/ToggleButton",
    "sap/ui/core/Icon",
    "sap/ui/unified/Calendar",
    "sap/ui/unified/DateRange",
    "sap/base/strings/formatMessage"
], function (BaseObject, Lib, JSONModel, DateFormat, DynamicDateRange, Popover, HBox, VBox, Text,
    List, StandardListItem, Toolbar, ToolbarSpacer, Button, ToggleButton, Icon, Calendar, DateRange,
    formatMessage) {
    "use strict";

    // Keys are DynamicDateRange operators, so DynamicDateRange.toDates() resolves them.
    var PRESET_KEYS = [
        "TODAY", "YESTERDAY",
        "THISWEEK", "LASTWEEK",
        "THISMONTH", "LASTMONTH",
        "THISQUARTER", "LASTQUARTER",
        "THISYEAR", "LASTYEAR"
    ];
    var DEFAULT_CHIPS = ["TODAY", "THISWEEK", "THISMONTH", "LASTMONTH", "THISYEAR"];
    var MODEL = "dpp";

    // Built-in English, used when messagebundle.properties cannot be loaded (e.g. IIS without a
    // MIME type for .properties answers 404) so the UI never shows raw keys like "DPP_TODAY".
    // Keep in sync with messagebundle.properties.
    var DEFAULT_TEXTS = {
        DPP_TODAY: "Today",
        DPP_YESTERDAY: "Yesterday",
        DPP_THISWEEK: "This Week",
        DPP_LASTWEEK: "Last Week",
        DPP_THISMONTH: "This Month",
        DPP_LASTMONTH: "Last Month",
        DPP_THISQUARTER: "This Quarter",
        DPP_LASTQUARTER: "Last Quarter",
        DPP_THISYEAR: "This Year",
        DPP_LASTYEAR: "Last Year",
        DPP_PLACEHOLDER: "Any date \u2014 pick a period or a date",
        DPP_QUICK_SELECT: "Quick select",
        DPP_HINT: "Click a start date, then an end date. For a single day, click it once and Apply.",
        DPP_NO_DATE: "No date selected \u2014 all dates",
        DPP_PICK_END: "{0} \u2013 pick an end date (or Apply for one day)",
        DPP_CLEAR: "Clear",
        DPP_CANCEL: "Cancel",
        DPP_APPLY: "Apply"
    };

    var oBundle;
    function text(sKey, aArgs) {
        var sText;
        try {
            oBundle = oBundle || Lib.getResourceBundleFor("bizd.daterange");
            // 3rd argument: return undefined instead of the key when the text is missing
            sText = oBundle && oBundle.getText(sKey, aArgs, true);
        } catch (e) {
            sText = undefined;
        }
        if (sText === undefined || sText === null || sText === sKey) {
            sText = DEFAULT_TEXTS[sKey] !== undefined
                ? formatMessage(DEFAULT_TEXTS[sKey], aArgs || [])
                : sKey;
        }
        return sText;
    }
    function presetText(sKey) {
        return PRESET_KEYS.indexOf(sKey) !== -1 ? text("DPP_" + sKey) : "";
    }

    var oISOFormat = DateFormat.getDateInstance({ pattern: "yyyy-MM-dd" });

    // Strip the time part (and unwrap UniversalDate)
    function dayOnly(d) {
        if (d && typeof d.getJSDate === "function") d = d.getJSDate();
        return d ? new Date(d.getFullYear(), d.getMonth(), d.getDate()) : null;
    }

    var Engine = BaseObject.extend("bizd.daterange.DatePeriodPickerEngine", {

        constructor: function (mOptions) {
            BaseObject.call(this);
            if (!mOptions || !mOptions.input) {
                throw new Error("bizd.daterange.DatePeriodPickerEngine: 'input' (sap.m.Input) is required");
            }
            this._oInput   = mOptions.input;
            this._oChips   = mOptions.chips || null;
            this._fnChange = mOptions.change || null;
            // displayFormat: what the field shows. valueFormat: what getRange() returns.
            this._oFormat      = DateFormat.getDateInstance({
                pattern: mOptions.displayFormat || mOptions.pattern || "MM/dd/yyyy"
            });
            this._oValueFormat = DateFormat.getDateInstance({
                pattern: mOptions.valueFormat || "yyyy-MM-dd"
            });

            var aPresetKeys = mOptions.presets || PRESET_KEYS;
            this._aChipKeys = mOptions.chipPresets || DEFAULT_CHIPS;
            this._oValue    = { preset: "", from: null, to: null, text: "" };

            this._oModel = new JSONModel({
                presets: PRESET_KEYS
                    .filter(function (k) { return aPresetKeys.indexOf(k) !== -1; })
                    .map(function (k) { return { key: k, text: presetText(k) }; }),
                draft: { preset: "", from: null, to: null, text: "" }
            });

            this._setupInput(mOptions.placeholder);
            this._buildChips();

            if (mOptions.value) {
                if (mOptions.value.preset) {
                    this.setPreset(mOptions.value.preset, true);
                } else {
                    this.setRange(mOptions.value.from, mOptions.value.to, true);
                }
            }
        },

        // ── Public API ────────────────────────────────────────────────────────
        getValue: function () {
            return Object.assign({}, this._oValue);
        },

        // Formatted with valueFormat (default "yyyy-MM-dd")
        getRange: function () {
            var v = this._oValue, f = this._oValueFormat;
            return { from: v.from ? f.format(v.from) : "", to: v.to ? f.format(v.to) : "" };
        },

        getISORange: function () {
            var v = this._oValue;
            return { from: v.from ? oISOFormat.format(v.from) : "", to: v.to ? oISOFormat.format(v.to) : "" };
        },

        isEmpty: function () {
            return !this._oValue.from;
        },

        setPreset: function (sPreset, bSilent) {
            var oDates = Engine.resolvePreset(sPreset);
            this._commit(sPreset, oDates.from, oDates.to, bSilent);
        },

        setRange: function (oFrom, oTo, bSilent) {
            this._commit("", dayOnly(oFrom), dayOnly(oTo), bSilent);
        },

        clear: function (bSilent) {
            this._commit("", null, null, bSilent);
        },

        open: function () {
            var oPopover = this._getPopover();
            var v = this._oValue;
            this._setDraft(v.preset, v.from, v.to);
            this._syncPopover();
            oPopover.openBy(this._oInput);
        },

        destroy: function () {
            if (this._oPopover) { this._oPopover.destroy(); this._oPopover = null; }
            if (this._oChips && !this._oChips.isDestroyed()) { this._oChips.destroyItems(); }
            if (this._oInput && !this._oInput.isDestroyed()) {
                this._oInput.detachValueHelpRequest(this.open, this);
            }
            this._oModel.destroy();
            BaseObject.prototype.destroy.apply(this, arguments);
        },

        // ── Field + chips ─────────────────────────────────────────────────────
        _setupInput: function (sPlaceholder) {
            var oInput = this._oInput;
            oInput.setShowValueHelp(true);
            oInput.setValueHelpOnly(true);
            oInput.setValueHelpIconSrc("sap-icon://calendar");
            if (sPlaceholder || !oInput.getPlaceholder()) {
                oInput.setPlaceholder(sPlaceholder || text("DPP_PLACEHOLDER"));
            }
            oInput.setValue("");
            oInput.attachValueHelpRequest(this.open, this);
        },

        _buildChips: function () {
            if (!this._oChips) return;
            var that = this;
            this._oChips.addStyleClass("bizDateChips");
            if (this._oChips.setWrap) this._oChips.setWrap("Wrap");
            this._oChips.destroyItems();
            this._aChipKeys.forEach(function (sKey) {
                that._oChips.addItem(new ToggleButton({
                    text: presetText(sKey) || sKey,
                    press: function () {
                        // Pressing the active chip again clears the date
                        if (that._oValue.preset === sKey) {
                            that.clear();
                        } else {
                            that.setPreset(sKey);
                        }
                    }
                }).data("preset", sKey));
            });
        },

        _refreshChips: function () {
            if (!this._oChips) return;
            var sPreset = this._oValue.preset;
            this._oChips.getItems().forEach(function (oChip) {
                oChip.setPressed(oChip.data("preset") === sPreset);
            });
        },

        // Store a value, update the field and chips, notify
        _commit: function (sPreset, oFrom, oTo, bSilent) {
            oFrom = oFrom || null;
            oTo   = oFrom ? (oTo || oFrom) : null;
            this._oValue = { preset: sPreset || "", from: oFrom, to: oTo, text: this._text(sPreset, oFrom, oTo) };
            this._oInput.setValue(this._oValue.text);
            this._refreshChips();
            if (!bSilent && this._fnChange) {
                this._fnChange(this.getValue());
            }
        },

        // ── Formatting ────────────────────────────────────────────────────────
        _fmt: function (d) {
            return d ? this._oFormat.format(d) : "";
        },

        // "This Month (11/01/2026 – 11/30/2026)", "11/03/2026 – 11/09/2026" or "11/05/2026"
        _text: function (sPreset, oFrom, oTo) {
            if (!oFrom) return "";
            var sRange = this._fmt(oFrom);
            if (oTo && oTo.getTime() !== oFrom.getTime()) sRange += " – " + this._fmt(oTo);
            var sName = presetText(sPreset);
            return sName ? sName + " (" + sRange + ")" : sRange;
        },

        // ── Popup ─────────────────────────────────────────────────────────────
        _getPopover: function () {
            if (this._oPopover) return this._oPopover;
            var that = this;

            this._oList = new List({
                mode: "SingleSelectMaster",
                showSeparators: "None",
                includeItemInSelection: true,
                selectionChange: this._onPresetSelect.bind(this),
                items: {
                    path: MODEL + ">/presets",
                    template: new StandardListItem({ title: "{" + MODEL + ">text}" })
                }
            }).addStyleClass("bizDpPresetList");

            this._oCalendar = new Calendar({
                intervalSelection: true,
                showWeekNumbers: false,
                select: this._onCalendarSelect.bind(this)
            });

            this._oPopover = new Popover({
                showHeader: false,
                placement: "Bottom",
                contentWidth: "auto",
                initialFocus: this._oCalendar,
                content: [
                    new HBox({ renderType: "Bare", items: [
                        new VBox({ renderType: "Bare", items: [
                            new Text({ text: text("DPP_QUICK_SELECT") }).addStyleClass("bizDpPresetsTitle"),
                            this._oList
                        ]}).addStyleClass("bizDpPresets"),
                        new VBox({ renderType: "Bare", items: [
                            this._oCalendar,
                            new Text({ text: text("DPP_HINT") }).addStyleClass("bizDpHint")
                        ]}).addStyleClass("bizDpCalendarPane")
                    ]}).addStyleClass("bizDpBody")
                ],
                footer: new Toolbar({ content: [
                    new Icon({ src: "sap-icon://appointment-2" }).addStyleClass("bizDpSummaryIcon"),
                    new Text({
                        text: {
                            path: MODEL + ">/draft/text",
                            formatter: function (s) { return s || text("DPP_NO_DATE"); }
                        }
                    }).addStyleClass("bizDpSummary"),
                    new ToolbarSpacer(),
                    new Button({ text: text("DPP_CLEAR"), type: "Transparent", press: function () {
                        that.clear();
                        that._oPopover.close();
                    }}),
                    new Button({ text: text("DPP_CANCEL"), type: "Transparent", press: function () {
                        that._oPopover.close();
                    }}),
                    new Button({ text: text("DPP_APPLY"), type: "Emphasized",
                        enabled: "{= !!${" + MODEL + ">/draft/from} }",
                        press: function () {
                            var d = that._oModel.getProperty("/draft");
                            that._commit(d.preset, d.from, d.to || d.from);
                            that._oPopover.close();
                        }
                    })
                ]}).addStyleClass("bizDpFooter")
            }).addStyleClass("bizDpPopover");

            this._oPopover.setModel(this._oModel, MODEL);
            // Destroyed together with the input's view
            this._oInput.addDependent(this._oPopover);
            return this._oPopover;
        },

        _setDraft: function (sPreset, oFrom, oTo) {
            var bOpenEnd = oFrom && !oTo;   // start picked, end not yet
            this._oModel.setProperty("/draft", {
                preset: sPreset || "",
                from:   oFrom || null,
                to:     oTo || null,
                text:   bOpenEnd ? text("DPP_PICK_END", [this._fmt(oFrom)]) : this._text(sPreset, oFrom, oTo)
            });
        },

        // Mirror the draft in the preset list and the calendar
        _syncPopover: function () {
            var oDraft = this._oModel.getProperty("/draft");
            var oList  = this._oList;

            oList.removeSelections(true);
            oList.getItems().forEach(function (oItem) {
                if (oItem.getBindingContext(MODEL).getProperty("key") === oDraft.preset) {
                    oList.setSelectedItem(oItem, true);
                }
            });

            var oCal = this._oCalendar;
            oCal.removeAllSelectedDates();
            if (oDraft.from) {
                oCal.addSelectedDate(new DateRange({ startDate: oDraft.from, endDate: oDraft.to || undefined }));
            }
            // Show the month with today if it is inside the range, else the start month
            var oToday   = dayOnly(new Date());
            var bTodayIn = oDraft.from && oToday >= oDraft.from && oToday <= (oDraft.to || oDraft.from);
            oCal.focusDate(!oDraft.from || bTodayIn ? oToday : oDraft.from);
        },

        _onPresetSelect: function (oEvent) {
            var sPreset = oEvent.getParameter("listItem").getBindingContext(MODEL).getProperty("key");
            var oDates  = Engine.resolvePreset(sPreset);
            this._setDraft(sPreset, oDates.from, oDates.to);
            this._syncPopover();
        },

        _onCalendarSelect: function () {
            var oRange = this._oCalendar.getSelectedDates()[0];
            this._setDraft("", oRange ? dayOnly(oRange.getStartDate()) : null,
                               oRange ? dayOnly(oRange.getEndDate())   : null);   // custom → no preset
            this._oList.removeSelections(true);
        }
    });

    // ── Static helpers ────────────────────────────────────────────────────────

    /** Create an engine (same as `new Engine(mOptions)`). */
    Engine.create = function (mOptions) {
        return new Engine(mOptions);
    };

    /** First and last day of a preset key, e.g. "THISMONTH" → { from: Date, to: Date } */
    Engine.resolvePreset = function (sPreset) {
        var aDates = DynamicDateRange.toDates({ operator: sPreset, values: [] }) || [];
        var oFrom  = dayOnly(aDates[0]);
        var oTo    = dayOnly(aDates[aDates.length - 1]) || oFrom;
        return { from: oFrom, to: oTo };
    };

    /** Preset keys in display order. */
    Engine.PRESET_KEYS = PRESET_KEYS.slice();

    /** Library text by key (messagebundle, falling back to built-in English). */
    Engine.text = text;

    return Engine;
});
