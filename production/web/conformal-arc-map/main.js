// conformal-arc-map — w=z²等角写像の湾曲座標帯
(function () {
  "use strict";
  window.MATERIAL = {
    id: "conformal-arc-map",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("conformal-arc-map", "proc-conformal-arc");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
