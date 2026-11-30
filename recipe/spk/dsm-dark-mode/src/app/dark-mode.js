// Dark Mode for the DSM desktop. DSM starts the hidden app SYNO.SDS.DarkMode.Agent in every session when the desktop loads
// (see the app config), and that adds dark.css to the page. The "Dark Mode" app is only a switch for the person's own account.
// DSM's desktop is not a documented API, so everything here fails quietly: with the style sheet missing or DSM changed, the
// desktop simply stays light.
(function () {
    var PKG = "dsm-dark-mode", BASE = "/webman/3rdparty/" + PKG + "/", ID = "dsm-dark-mode";
    var dm = window.DsmDarkMode = {on: false, started: false};

    function quiet(fn) { try { return fn(); } catch (e) { return undefined; } }
    function link(doc, file) {
        var l = doc.createElement("link");
        l.id = ID; l.rel = "stylesheet"; l.href = BASE + file;
        (doc.head || doc.documentElement).appendChild(l);
    }
    function addTo(doc, file) { if (doc && !doc.getElementById(ID)) { link(doc, file); } }
    function removeFrom(doc) { var l = doc && doc.getElementById(ID); if (l) { l.parentNode.removeChild(l); } }

    // pages of their own inside windows (same origin): the picture fix-up only, see dark-frame.css
    function eachFrame(fn) {
        var frames = document.getElementsByTagName("iframe");
        for (var i = 0; i < frames.length; i++) { quiet(function () { var d = frames[i].contentDocument; if (d && d.location.origin === location.origin) { fn(d, frames[i]); } }); }
    }
    function frameLoaded(frame) {
        if (!dm.on) { return; }
        quiet(function () { var d = frame.contentDocument; if (d && d.location.origin === location.origin) { addTo(d, "dark-frame.css"); } });
    }
    function watchFrames() {
        if (dm.observer || !window.MutationObserver) { return; }
        dm.observer = new MutationObserver(function (list) {
            list.forEach(function (m) {
                for (var i = 0; i < m.addedNodes.length; i++) {
                    var n = m.addedNodes[i];
                    if (n.nodeType !== 1) { continue; }
                    var frames = n.tagName === "IFRAME" ? [n] : n.getElementsByTagName ? n.getElementsByTagName("iframe") : [];
                    for (var j = 0; j < frames.length; j++) {
                        (function (f) { f.addEventListener("load", function () { frameLoaded(f); }); frameLoaded(f); })(frames[j]);
                    }
                }
            });
        });
        dm.observer.observe(document.body, {childList: true, subtree: true});
    }

    // ---- the person's own rules -----------------------------------------------------------------------------------------
    // "keep": CSS selectors whose elements keep their normal (light) colors, one per line. "css": free CSS added after the
    // theme. Both are stored in the person's own DSM user settings and only ever applied to that person's own desktop.
    var LIMITS = {rules: 50, selector: 200, css: 20000};
    var KEEP = "filter: invert(1) hue-rotate(180deg)";
    // selector lines to {selectors: [...], errors: [...]}; anything that could end the rule or start another is refused
    dm.parseKeep = function (text) {
        var out = {selectors: [], errors: []};
        String(text || "").split(/\n/).forEach(function (line, i) {
            line.split(",").forEach(function (part) {
                var s = part.trim();
                if (!s) { return; }
                if (s.length > LIMITS.selector) { out.errors.push("Line " + (i + 1) + ": too long."); }
                else if (/[{};<@\\]/.test(s)) { out.errors.push("Line " + (i + 1) + ": not a plain selector."); }
                else if (out.selectors.length >= LIMITS.rules) { out.errors.push("At most " + LIMITS.rules + " selectors."); }
                else { out.selectors.push(s); }
            });
        });
        return out;
    };
    dm.rulesCss = function (keepText, css) {
        var keep = dm.parseKeep(keepText), parts = keep.selectors.map(function (s) {
            return s + " {" + KEEP + "}\n" + s + " img, " + s + " video, " + s + " canvas {filter: none}";
        });
        if (css && String(css).trim()) { parts.push(String(css).slice(0, LIMITS.css)); }
        return parts.join("\n");
    };
    function setCustom(doc, css) {
        var s = doc.getElementById(ID + "-custom");
        if (!css) { if (s) { s.parentNode.removeChild(s); } return; }
        if (!s) { s = doc.createElement("style"); s.id = ID + "-custom"; (doc.head || doc.documentElement).appendChild(s); }
        s.textContent = css;
    }

    function get(key, fallback) { var v = quiet(function () { return SYNO.SDS.UserSettings.getProperty("DarkMode", key); }); return v === undefined || v === null ? fallback : v; }
    dm.settings = function () { return {enabled: get("enabled", true) !== false, keep: String(get("keep", "")), css: String(get("css", ""))}; };
    dm.store = function (key, value) { quiet(function () { SYNO.SDS.UserSettings.setProperty("DarkMode", key, value); }); };

    dm.apply = function (on) {
        dm.on = !!on;
        if (dm.on) {
            addTo(document, "dark.css"); watchFrames(); eachFrame(function (d) { addTo(d, "dark-frame.css"); });
            var s = dm.settings(); setCustom(document, dm.rulesCss(s.keep, s.css));
        } else { removeFrom(document); setCustom(document, ""); eachFrame(function (d) { removeFrom(d); }); }
    };
    dm.save = function (on) { dm.store("enabled", !!on); };
    dm.enabled = function () { return dm.settings().enabled; };
    dm.saveRules = function (keepText, css) { dm.store("keep", String(keepText || "")); dm.store("css", String(css || "")); if (dm.on) { setCustom(document, dm.rulesCss(keepText, css)); } };
    dm.start = function () { if (!dm.started) { dm.started = true; dm.apply(dm.enabled()); } };
})();

Ext.define("SYNO.SDS.DarkMode.Agent", {
    extend: "SYNO.SDS.AppInstance",
    initInstance: function () {
        this.addInstance(new Ext.Component({appInstance: this}));   // no window: DSM only needs an instance to keep alive
        window.DsmDarkMode.start();
    }
});

Ext.define("SYNO.SDS.DarkMode.Application", {
    extend: "SYNO.SDS.AppInstance",
    appWindowName: "SYNO.SDS.DarkMode.MainWindow"
});

Ext.define("SYNO.SDS.DarkMode.MainWindow", {
    extend: "SYNO.SDS.AppWindow",

    constructor: function (cfg) {
        this.appInstance = cfg.appInstance;   // DSM reads icon/app info from it during construction
        var box = "width:100%;box-sizing:border-box;border:1px solid rgba(128,128,128,.5);border-radius:6px;padding:8px;font:13px/1.4 monospace;background:transparent;color:inherit;resize:vertical";
        var html = '<div style="padding:20px 24px;font-size:14px;line-height:1.5">' +
            '<label style="display:flex;gap:12px;align-items:flex-start;cursor:pointer"><input type="checkbox" id="dm-on" style="margin-top:3px;cursor:pointer">' +
            '<span><b>Dark mode</b><br><span style="opacity:.7">For your account only. It changes how the DSM desktop looks, nothing else.</span></span></label>' +
            '<div style="margin:20px 0 4px"><b>Keep original colors</b></div>' +
            '<div style="opacity:.7;font-size:13px;margin-bottom:6px">CSS selectors, one per line. What they match keeps its normal, light colors. For example <code>.my-panel</code> or <code>#some-id</code>.</div>' +
            '<textarea id="dm-keep" rows="3" spellcheck="false" style="' + box + '"></textarea>' +
            '<div style="margin:16px 0 4px"><b>Custom CSS</b></div>' +
            '<div style="opacity:.7;font-size:13px;margin-bottom:6px">Added after the dark theme, on the desktop itself (not inside windows that are pages of their own).</div>' +
            '<textarea id="dm-css" rows="5" spellcheck="false" style="' + box + '"></textarea>' +
            '<div style="display:flex;gap:10px;align-items:center;margin-top:14px">' +
            '<button type="button" id="dm-save" style="padding:6px 18px;border:0;border-radius:6px;background:#1769c9;color:#fff;cursor:pointer">Save</button>' +
            '<button type="button" id="dm-reset" style="padding:6px 14px;border:1px solid rgba(128,128,128,.6);border-radius:6px;background:transparent;color:inherit;cursor:pointer">Clear rules</button>' +
            '<span id="dm-msg" role="status" style="font-size:13px"></span></div></div>';
        this.callParent([Ext.apply({
            width: 560, height: 640, minWidth: 420, minHeight: 420,
            layout: "fit", autoScroll: true,
            items: [{
                xtype: "box", autoEl: {tag: "div"}, html: html,
                listeners: {
                    afterrender: function (b) {
                        var q = function (id) { return b.el.dom.querySelector(id); }, dm = window.DsmDarkMode, s = dm.settings();
                        var on = q("#dm-on"), keep = q("#dm-keep"), css = q("#dm-css"), msg = q("#dm-msg");
                        on.checked = s.enabled; keep.value = s.keep; css.value = s.css;
                        on.onchange = function () { dm.save(on.checked); dm.apply(on.checked); };
                        function say(t, bad) { msg.textContent = t; msg.style.color = bad ? "#d9534f" : "inherit"; }
                        q("#dm-save").onclick = function () {
                            var r = dm.parseKeep(keep.value);
                            if (r.errors.length) { say(r.errors[0], true); return; }
                            dm.saveRules(keep.value, css.value); say("Saved.");
                        };
                        q("#dm-reset").onclick = function () { keep.value = ""; css.value = ""; dm.saveRules("", ""); say("Rules cleared."); };
                    }
                }
            }]
        }, cfg)]);
    }
});
