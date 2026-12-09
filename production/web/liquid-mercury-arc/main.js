// liquid-mercury-arc — 黒曜石面を滑る液体金属の減衰メニスカス
(function () {
  "use strict";
  window.MATERIAL = {
    id: "liquid-mercury-arc",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("liquid-mercury-arc", "proc-mercury-arc");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
