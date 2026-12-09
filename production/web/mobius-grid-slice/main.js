// mobius-grid-slice — 双対メビウス複素写像の渦流格子
(function () {
  "use strict";
  window.MATERIAL = {
    id: "mobius-grid-slice",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("mobius-grid-slice", "img-mobius-grid");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
