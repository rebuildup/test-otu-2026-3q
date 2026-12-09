// pleated-chevron-fold — 折板コンクリートとアルミ肋材の階層庇
(function () {
  "use strict";
  window.MATERIAL = {
    id: "pleated-chevron-fold",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("pleated-chevron-fold", "proc-chevron-fold");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
