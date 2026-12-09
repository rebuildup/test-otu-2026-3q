// bezier-tension-arcs — ベジェ制御点と張力接線ハンドルの軌道
(function () {
  "use strict";
  window.MATERIAL = {
    id: "bezier-tension-arcs",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("bezier-tension-arcs", "proc-bezier-tension");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
