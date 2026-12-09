// prompt-echo-cards — 反復修正インデックスカードの層束
(function () {
  "use strict";
  window.MATERIAL = {
    id: "prompt-echo-cards",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("prompt-echo-cards", "img-echo-cards");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
