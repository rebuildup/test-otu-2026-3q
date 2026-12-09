// pcb-copper-bend — 金メッキプリント基板のインピーダンス配線路
(function () {
  "use strict";
  window.MATERIAL = {
    id: "pcb-copper-bend",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("pcb-copper-bend", "proc-pcb-bend");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
