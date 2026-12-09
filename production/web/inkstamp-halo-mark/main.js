// inkstamp-halo-mark — 活版インク滲みとパルス同心印影
(function () {
  "use strict";
  window.MATERIAL = {
    id: "inkstamp-halo-mark",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("inkstamp-halo-mark", "proc-inkstamp-halo");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
