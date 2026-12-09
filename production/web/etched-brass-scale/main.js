// etched-brass-scale — バーニア目盛り彫り込み真鍮計測柱
(function () {
  "use strict";
  window.MATERIAL = {
    id: "etched-brass-scale",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("etched-brass-scale", "proc-brass-scale");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
