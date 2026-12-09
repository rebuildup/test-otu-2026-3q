// ai-candidate-prism — 多候補生成と文脈剪定の分光プリズム
(function () {
  "use strict";
  window.MATERIAL = {
    id: "ai-candidate-prism",
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial("ai-candidate-prism", "proc-ai-prism");
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
