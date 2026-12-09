// glazed-hook-pendulum — 青磁・瑠璃釉陶製フックの減衰振子
(function () {
  "use strict";
  window.MATERIAL = {
    id: "glazed-hook-pendulum",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("glazed-hook-pendulum", "img-hook-pendulum");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
