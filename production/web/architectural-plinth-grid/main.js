// architectural-plinth-grid — 打放しコンクリート台座と真鍮基準溝の3D空間
(function () {
  "use strict";
  window.MATERIAL = {
    id: "architectural-plinth-grid",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("architectural-plinth-grid", "proc-plinth-grid");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
