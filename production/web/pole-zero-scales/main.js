// pole-zero-scales — 不等長石英ビームの極・零点レティクル天秤
(function () {
  "use strict";
  window.MATERIAL = {
    id: "pole-zero-scales",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("pole-zero-scales", "img-pole-zero");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
