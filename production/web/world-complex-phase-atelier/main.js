// world-complex-phase-atelier — 双対メビウス渦と極・零点・ナイキスト軌跡の数理空間
(function () {
  "use strict";
  window.WORLD = {
    id: "world-complex-phase-atelier",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("world-complex-phase-atelier", "world-complex-atelier");
      Object.assign(window.WORLD, inst);
      window.WORLD.ready = true;
      return window.WORLD;
    },
    draw() {},
  };
  window.__worldReady = window.WORLD.init();
})();
