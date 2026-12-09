// nyquist-glow-curve — 安定限界点(-1,0)を回避するナイキスト軌跡
(function () {
  "use strict";
  window.MATERIAL = {
    id: "nyquist-glow-curve",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("nyquist-glow-curve", "proc-nyquist-curve");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
