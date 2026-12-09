// cross-valve-pin — 直交アルミ管路と境界アクセス弁
(function () {
  "use strict";
  window.MATERIAL = {
    id: "cross-valve-pin",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("cross-valve-pin", "proc-cross-valve");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
