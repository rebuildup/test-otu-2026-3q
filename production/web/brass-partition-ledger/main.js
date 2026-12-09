// brass-partition-ledger — 真鍮天秤と分割配分プレート
(function () {
  "use strict";
  window.MATERIAL = {
    id: "brass-partition-ledger",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("brass-partition-ledger", "img-brass-ledger");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
