// Background: a faint, slow code rain (violet and pink glyphs). Paused when the tab is hidden, a dialog is open, a video plays or a voice is being made; still if reduced motion is on.
(function () {
  const c = document.getElementById("rain"), x = c.getContext("2d");
  const glyphs = "ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789ABCDEF<>/{}=+*";
  const fs = 16; let cols = 0, drops = [], w = 0, h = 0;
  function sizeIt() { w = c.width = Math.ceil(innerWidth / 1.5); h = c.height = Math.ceil(innerHeight / 1.5); cols = Math.ceil(w / fs); drops = Array.from({ length: cols }, () => Math.random() * h / fs); x.clearRect(0, 0, w, h); }
  function frame() {
    x.globalCompositeOperation = "destination-out"; x.fillStyle = "rgba(0,0,0,.12)"; x.fillRect(0, 0, w, h); x.globalCompositeOperation = "source-over";
    x.font = fs + "px 'Share Tech Mono',monospace";
    for (let i = 0; i < cols; i++) {
      if (i % 2) continue;  // every other column: sparser, calmer
      const ch = glyphs[(Math.random() * glyphs.length) | 0], y = drops[i] * fs, r = Math.random();
      x.fillStyle = r < .03 ? "#f2e7ff" : r < .05 ? "#ff4fd8" : i % 3 ? "#ff69ed" : "#c999ff";
      x.fillText(ch, i * fs, y);
      if (y > h && Math.random() > .975) drops[i] = 0; else drops[i] += 1;
    }
  }
  sizeIt(); let rw = innerWidth, rh = innerHeight; // a phone's address bar sliding away is not a new size
  addEventListener("resize", () => { if (innerWidth === rw && Math.abs(innerHeight - rh) < 160) return; rw = innerWidth; rh = innerHeight; sizeIt(); });
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { for (let i = 0; i < 120; i++) frame(); return; }
  const v = document.getElementById("v"); (function loop() { setTimeout(() => requestAnimationFrame(loop), 95); if (document.hidden || document.querySelector("dialog[open]") || window.APP?.busy || (v && !v.paused)) return; frame(); })();
})();
