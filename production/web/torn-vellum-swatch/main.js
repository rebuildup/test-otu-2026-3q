// torn-vellum-swatch — ちぎりトレーシング和紙と墨払いの重なり
(function () {
  "use strict";
  window.MATERIAL = {
    id: "torn-vellum-swatch",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("torn-vellum-swatch", "proc-torn-vellum");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
