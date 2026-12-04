/* BizNav — tiny stand-in for the Odoo public-interaction runtime, so the
   industry-app page scripts run on a static site. Provides odoo.define,
   @web/public/interaction (Interaction) and @web/core/registry, then mounts
   every registered interaction on its selector once the DOM is ready. */
(function () {
  "use strict";
  var mods = {}, waiting = [], classes = [];
  function Interaction(el) { this.el = el; this.__cleanups = []; }
  Interaction.prototype.setup = function () {};
  Interaction.prototype.start = function () {};
  Interaction.prototype.destroy = function () {};
  Interaction.prototype.addListener = function (target, ev, fn, opts) {
    var self = this, bound = fn.bind(this);
    var list = !target ? [] : (target.forEach && !target.addEventListener) ? Array.from(target) : [target];
    list.forEach(function (t) {
      t.addEventListener(ev, bound, opts);
      self.__cleanups.push(function () { t.removeEventListener(ev, bound, opts); });
    });
    return function () {};
  };
  // ES class syntax needs a real class to extend
  var InteractionClass = class {
    constructor(el, env, services) { this.el = el; this.__cleanups = []; }
    setup() {} start() {} destroy() {}
    addListener(target, ev, fn, opts) { return Interaction.prototype.addListener.call(this, target, ev, fn, opts); }
  };
  var registry = {
    category: function () {
      var api = { add: function (name, Cls) { classes.push(Cls); return api; } };
      return api;
    }
  };
  mods["@web/public/interaction"] = { Interaction: InteractionClass };
  mods["@web/core/registry"] = { registry: registry };
  function tryRun() {
    var progressed = true;
    while (progressed) {
      progressed = false;
      for (var i = 0; i < waiting.length; i++) {
        var w = waiting[i];
        if (w.deps.every(function (d) { return d in mods; })) {
          waiting.splice(i, 1); i--;
          progressed = true;
          try { mods[w.name] = w.factory(function (d) { return mods[d]; }) || {}; }
          catch (e) { console.error("[gren] module failed", w.name, e); mods[w.name] = {}; }
        }
      }
    }
  }
  window.odoo = window.odoo || {};
  window.odoo.define = function (name, deps, factory) {
    waiting.push({ name: name, deps: deps || [], factory: factory });
    tryRun();
  };
  function absolutise() {
    // 3D scene modules are loaded with import(url): make their paths absolute
    document.querySelectorAll("*").forEach(function (el) {
      for (var i = 0; i < el.attributes.length; i++) {
        var a = el.attributes[i];
        if (/^data-[\w-]*url$/.test(a.name) && a.value && /^assets\//.test(a.value)) {
          a.value = new URL(a.value, location.href).href;
        }
      }
    });
  }
  function mount() {
    absolutise();
    if (waiting.length) { console.warn("[gren] unresolved modules", waiting.map(function (w) { return w.name; })); }
    classes.forEach(function (C) {
      if (!C.selector) { return; }
      document.querySelectorAll(C.selector).forEach(function (el) {
        try { var inst = new C(el); inst.setup(); inst.start(); }
        catch (e) { console.error("[gren] interaction failed", C.name, e); }
      });
    });
  }
  window.GrenRuntime = { mount: function () {
    if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", mount); } else { mount(); }
  } };
})();
