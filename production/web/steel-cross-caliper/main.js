// steel-cross-caliper — ステンレス精密製図キャリパーの直交治具
(function () {
  "use strict";
  window.MATERIAL = {
    id: "steel-cross-caliper",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("steel-cross-caliper", "proc-steel-caliper");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
