// cantilever-beam-eave — 片持ち梁とoak支柱の庇シェルター
(function () {
  "use strict";
  window.MATERIAL = {
    id: "cantilever-beam-eave",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("cantilever-beam-eave", "proc-cantilever-eave");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
