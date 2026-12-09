// woodcut-root-fan — 木版彫り代襲分岐の扇形根系
(function () {
  "use strict";
  window.MATERIAL = {
    id: "woodcut-root-fan",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("woodcut-root-fan", "img-woodcut-fan");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
