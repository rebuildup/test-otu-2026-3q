// solenoid-relay-bank — 透明樹脂封入4連ソレノイド遅延リレー
(function () {
  "use strict";
  window.MATERIAL = {
    id: "solenoid-relay-bank",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("solenoid-relay-bank", "img-solenoid-bank");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
