// hurwitz-matrix-blocks — フルビッツ安定判別の段差スレート板群
(function () {
  "use strict";
  window.MATERIAL = {
    id: "hurwitz-matrix-blocks",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("hurwitz-matrix-blocks", "proc-hurwitz-blocks");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
