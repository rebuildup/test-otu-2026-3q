// letterpress-lead-type — 活版印刷の鉛インテルと真鍮罫線橋梁
(function () {
  "use strict";
  window.MATERIAL = {
    id: "letterpress-lead-type",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("letterpress-lead-type", "proc-letterpress-bridge");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
