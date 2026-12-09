// woodcut-inheritance-tree — 水平双対木版による代襲相続分岐樹
(function () {
  "use strict";
  window.MATERIAL = {
    id: "woodcut-inheritance-tree",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("woodcut-inheritance-tree", "img-woodcut-tree");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
