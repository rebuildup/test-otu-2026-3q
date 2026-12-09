// logic-hazard-wave — 伝搬遅延競合とハザード・グリッチ波形
(function () {
  "use strict";
  window.MATERIAL = {
    id: "logic-hazard-wave",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("logic-hazard-wave", "proc-logic-hazard");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
