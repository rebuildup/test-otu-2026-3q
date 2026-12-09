// twin-register-beacons — 二連JK-FFガラス管状態反転ビーコン
(function () {
  "use strict";
  window.MATERIAL = {
    id: "twin-register-beacons",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("twin-register-beacons", "proc-twin-beacons");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
