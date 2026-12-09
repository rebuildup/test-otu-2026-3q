// optical-caustic-veil — 暗室ガラス集光コースティクスと微粒子ヴェール
(function () {
  "use strict";
  window.MATERIAL = {
    id: "optical-caustic-veil",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("optical-caustic-veil", "hybrid-caustic-veil");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
