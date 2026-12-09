// cyanotype-zig-ribbon — 青写真焼付けステップ応答波形リボン
(function () {
  "use strict";
  window.MATERIAL = {
    id: "cyanotype-zig-ribbon",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("cyanotype-zig-ribbon", "proc-cyanotype-zig");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
