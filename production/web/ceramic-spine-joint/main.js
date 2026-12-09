// ceramic-spine-joint — 磁器椎骨と黒鉛スリップリングの同期軸
(function () {
  "use strict";
  window.MATERIAL = {
    id: "ceramic-spine-joint",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("ceramic-spine-joint", "img-ceramic-spine");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
