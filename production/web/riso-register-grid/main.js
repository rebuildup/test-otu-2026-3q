// riso-register-grid — 二色見当ずれリソグラフ格子版面
(function () {
  "use strict";
  window.MATERIAL = {
    id: "riso-register-grid",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("riso-register-grid", "img-riso-grid");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
