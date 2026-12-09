// glass-botanical-graft — 琥珀硼珪酸ガラスの親等継承接ぎ木樹
(function () {
  "use strict";
  window.MATERIAL = {
    id: "glass-botanical-graft",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("glass-botanical-graft", "proc-glass-graft");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
