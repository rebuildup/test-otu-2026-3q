// riso-washi-backdrop — 和紙繊維とリソグラフ見当グリッドの印刷地
(function () {
  "use strict";
  window.MATERIAL = {
    id: "riso-washi-backdrop",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("riso-washi-backdrop", "hybrid-riso-backdrop");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
