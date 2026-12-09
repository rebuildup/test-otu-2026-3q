// halftone-echo-plates — 対向スリット網点の二連スクリーン印刷版
(function () {
  "use strict";
  window.MATERIAL = {
    id: "halftone-echo-plates",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("halftone-echo-plates", "proc-halftone-echo");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
