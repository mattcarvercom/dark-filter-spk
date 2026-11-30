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

    dm.apply = function (on) {
        dm.on = !!on;
        if (dm.on) { addTo(document, "dark.css"); watchFrames(); eachFrame(function (d) { addTo(d, "dark-frame.css"); }); }
        else { removeFrom(document); eachFrame(function (d) { removeFrom(d); }); }
    };
    // dark unless the person turned it off
    dm.enabled = function () { return quiet(function () { return SYNO.SDS.UserSettings.getProperty("DarkMode", "enabled"); }) !== false; };
    dm.save = function (on) { quiet(function () { SYNO.SDS.UserSettings.setProperty("DarkMode", "enabled", !!on); }); };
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
        this.callParent([Ext.apply({
            width: 420, height: 190, resizable: false, maximizable: false, minimizable: true,
            layout: "fit",
            items: [{
                xtype: "box",
                autoEl: {tag: "div", style: "padding:24px 28px;font-size:14px;line-height:1.5"},
                html: '<label style="display:flex;gap:12px;align-items:flex-start;cursor:pointer"><input type="checkbox" id="dsm-dark-mode-switch" style="margin-top:3px;cursor:pointer">' +
                      '<span><b>Dark mode</b><br><span style="opacity:.7">For your account only. It changes how the DSM desktop looks, nothing else.</span></span></label>',
                listeners: {
                    afterrender: function (box) {
                        var input = box.el.dom.querySelector("#dsm-dark-mode-switch");
                        input.checked = window.DsmDarkMode.enabled();
                        input.onchange = function () { window.DsmDarkMode.save(input.checked); window.DsmDarkMode.apply(input.checked); };
                    }
                }
            }]
        }, cfg)]);
    }
});
