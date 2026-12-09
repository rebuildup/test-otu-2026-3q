// silk-tension-hook — ピン留め絹糸による均衡張力ストリング弧
(function () {
  "use strict";
  window.MATERIAL = {
    id: "silk-tension-hook",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("silk-tension-hook", "proc-silk-tension");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
