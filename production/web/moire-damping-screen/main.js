// moire-damping-screen — 減衰振動モアレ干渉スクリーン
(function () {
  "use strict";
  window.MATERIAL = {
    id: "moire-damping-screen",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("moire-damping-screen", "proc-moire-screen");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
