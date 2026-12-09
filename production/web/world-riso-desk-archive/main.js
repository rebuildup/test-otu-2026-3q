// world-riso-desk-archive — リソグラフ見当版面と記録カードの印刷机空間
(function () {
  "use strict";
  window.WORLD = {
    id: "world-riso-desk-archive",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("world-riso-desk-archive", "world-riso-desk");
      Object.assign(window.WORLD, inst);
      window.WORLD.ready = true;
      return window.WORLD;
    },
    draw() {},
  };
  window.__worldReady = window.WORLD.init();
})();
