// micro-aperture-box — 光学絞り式ページング隔壁セル
(function () {
  "use strict";
  window.MATERIAL = {
    id: "micro-aperture-box",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("micro-aperture-box", "img-aperture-box");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
