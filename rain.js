// Background: a faint, slow code rain (cyan and blue glyphs, the odd magenta one). Paused when the tab is hidden, a dialog is open, a video plays or a voice is being made; still if reduced motion is on.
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
      x.fillStyle = r < .03 ? "#e7ecff" : r < .05 ? "#ff4fd8" : i % 3 ? "#36e2ff" : "#6f8dff";
      x.fillText(ch, i * fs, y);
      if (y > h && Math.random() > .975) drops[i] = 0; else drops[i] += 1;
    }
  }
  sizeIt(); addEventListener("resize", sizeIt);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { for (let i = 0; i < 120; i++) frame(); return; }
  const v = document.getElementById("v"); let last = 0; (function loop(t) { requestAnimationFrame(loop); if (t - last < 95 || document.hidden || document.querySelector("dialog[open]") || window.APP?.busy || (v && !v.paused)) return; last = t; frame(); })(0);
})();
