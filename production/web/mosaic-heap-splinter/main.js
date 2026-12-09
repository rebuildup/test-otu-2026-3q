// mosaic-heap-splinter — メモリ解放断片のアクリル散乱モザイク
(function () {
  "use strict";
  window.MATERIAL = {
    id: "mosaic-heap-splinter",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("mosaic-heap-splinter", "proc-mosaic-splinter");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
