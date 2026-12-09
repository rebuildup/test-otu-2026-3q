// world-optical-bench-hall — 暗室コンクリート台座と光学計器ベンチの3D空間
(function () {
  "use strict";
  window.WORLD = {
    id: "world-optical-bench-hall",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("world-optical-bench-hall", "world-optical-bench");
      Object.assign(window.WORLD, inst);
      window.WORLD.ready = true;
      return window.WORLD;
    },
    draw() {},
  };
  window.__worldReady = window.WORLD.init();
})();
