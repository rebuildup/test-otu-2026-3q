// cutpaper-spiral-coil — 色紙積層による反復修正スパイラル
(function () {
  "use strict";
  window.MATERIAL = {
    id: "cutpaper-spiral-coil",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("cutpaper-spiral-coil", "proc-paper-spiral");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
