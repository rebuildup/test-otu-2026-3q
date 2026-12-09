// phase-prism-loop — 真鍮と燻製ガラスの位相差プリズム循環器
(function () {
  "use strict";
  window.MATERIAL = {
    id: "phase-prism-loop",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("phase-prism-loop", "img-phase-prism");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
