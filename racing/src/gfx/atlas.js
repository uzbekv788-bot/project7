import * as THREE from "three";

/** Every sign in the game, drawn on one canvas. All names and brands are made up. */
const F = '"Arial Narrow","Roboto Condensed","Helvetica Neue",Arial,sans-serif';
const NEON = ["#ff3d7f", "#22e3ff", "#ffb020", "#8a6bff", "#39f5a0", "#ff5a2a", "#f4f7ff"];

export function makeAtlas() {
  const c = document.createElement("canvas");
  c.width = c.height = 2048;
  const g = c.getContext("2d");
  const rects = {};
  let [x, y, row] = [4, 4, 0];
  const put = (key, w, h, draw) => {
    if (x + w + 4 > 2048) {
      x = 4;
      y += row + 6;
      row = 0;
    }
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.translate(x, y);
    g.textAlign = "center";
    g.textBaseline = "middle";
    draw(w, h);
    g.restore();
    rects[key] = { uv: [(x + 1) / 2048, 1 - (y + h - 1) / 2048, (x + w - 1) / 2048, 1 - (y + 1) / 2048], ratio: w / h };
    x += w + 6;
    row = Math.max(row, h);
  };
  const text = (t, px, py, size, fill, weight = 900, glow = 0, font = F) => {
    g.font = `${weight} ${size}px ${font}`;
    g.fillStyle = fill;
    if (glow) {
      g.shadowColor = fill;
      g.shadowBlur = glow;
      g.fillText(t, px, py);
      g.shadowBlur = glow * 0.4;
    }
    g.fillText(t, px, py);
    g.shadowBlur = 0;
  };
  const fit = (t, w, size, weight = 900) => {
    g.font = `${weight} ${size}px ${F}`;
    return Math.min(size, (size * w) / g.measureText(t).width);
  };

  // Neon names over shops: [text, colour]
  ["ОРБИТА", "ВОЛЬТА", "НЕОМА", "КАФЕ 24", "МИРАЖ", "АТОМ", "ЛАЗУРЬ", "ГРОТ", "ПУЛЬС", "СИГМА", "БАР «РИФ»", "КИНО", "ЗЕНИТ", "ТОЧКА", "ЛОТОС", "ОТЕЛЬ"].forEach((t, i) => {
    const col = NEON[i % NEON.length];
    put("neon" + i, 380, 96, (w, h) => {
      g.fillStyle = "rgba(8,9,14,1)";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = col;
      g.lineWidth = 5;
      if (i % 3 !== 1) g.strokeRect(8, 8, w - 16, h - 16);
      text(t, w / 2, h / 2 + 3, fit(t, w - 60, 66), col, 800, 16);
    });
  });
  // Tall vertical signs
  ["ОТЕЛЬ", "БАНЯ", "РАДИО", "ТЕАТР", "ЛАПША", "ТАНЦЫ"].forEach((t, i) => {
    const col = NEON[(i * 2 + 1) % NEON.length];
    put("tall" + i, 92, 380, (w, h) => {
      g.fillStyle = i % 2 ? col : "#0a0b12";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = i % 2 ? "#0a0b12" : col;
      g.lineWidth = 5;
      g.strokeRect(7, 7, w - 14, h - 14);
      [...t].forEach((ch, k) => text(ch, w / 2, 40 + (k + 0.5) * ((h - 70) / t.length), 58, i % 2 ? "#0a0b12" : col, 900, i % 2 ? 0 : 14));
    });
  });
  // Large screens and hoardings
  const ad = (key, bg, draw) =>
    put(key, 500, 250, (w, h) => {
      const q = g.createLinearGradient(0, 0, w, h);
      bg.forEach((b, i) => q.addColorStop(i / (bg.length - 1), b));
      g.fillStyle = q;
      g.fillRect(0, 0, w, h);
      draw(w, h);
    });
  ad("ad0", ["#ff4a1c", "#ff9a2e"], (w, h) => {
    text("РАЗРЯД", w / 2, h * 0.44, 118, "#10131a");
    text("НОЧНАЯ СЕРИЯ", w / 2, h * 0.78, 38, "#10131a", 700);
  });
  ad("ad1", ["#071a3a", "#0b57a8", "#19b6e8"], (w, h) => {
    text("KAZEHI", w / 2, h * 0.4, 96, "#ffffff");
    text("РЮ 24 · РОЖДЁН НОЧЬЮ", w / 2, h * 0.74, 34, "#bfe9ff", 600);
  });
  ad("ad2", ["#101014", "#3b0d52"], (w, h) => {
    g.fillStyle = "#ffd23e";
    g.beginPath();
    g.moveTo(70, 30);
    g.lineTo(30, 140);
    g.lineTo(64, 140);
    g.lineTo(44, 222);
    g.lineTo(122, 100);
    g.lineTo(82, 100);
    g.lineTo(106, 30);
    g.fill();
    text("ГРОЗА", w * 0.6, h * 0.42, 92, "#ffd23e");
    text("энергия без сна", w * 0.6, h * 0.74, 36, "#f4ecff", 500);
  });
  ad("ad3", ["#e9eef2", "#b9c6d2"], (w, h) => {
    text("VETRA", w / 2, h * 0.42, 110, "#14181f");
    text("СТИЛЕТ. ЛИНИЯ ВЕТРА", w / 2, h * 0.76, 32, "#c8102e", 700);
  });
  ad("ad4", ["#02110d", "#06604a"], (w, h) => {
    text("ТАЙГА", w / 2, h * 0.42, 108, "#d8ffe9");
    text("шины для плохой погоды", w / 2, h * 0.76, 34, "#8ce8c0", 500);
  });
  ad("ad5", ["#2b0610", "#b0103a"], (w, h) => {
    text("HOLT", w / 2, h * 0.42, 128, "#ffe9df");
    text("ГРОМ ПОД КАПОТОМ", w / 2, h * 0.77, 34, "#ffb9a0", 700);
  });
  // Road furniture
  put("arrowL", 250, 130, (w, h) => {
    g.fillStyle = "#e8eaec";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#c4121f";
    for (let i = 0; i < 3; i++) {
      const o = 18 + i * 78;
      g.beginPath();
      g.moveTo(o + 54, 10);
      g.lineTo(o, h / 2);
      g.lineTo(o + 54, h - 10);
      g.lineTo(o + 82, h - 10);
      g.lineTo(o + 28, h / 2);
      g.lineTo(o + 82, 10);
      g.fill();
    }
  });
  put("arrowR", 250, 130, (w, h) => {
    g.translate(w, 0);
    g.scale(-1, 1);
    g.fillStyle = "#e8eaec";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#c4121f";
    for (let i = 0; i < 3; i++) {
      const o = 18 + i * 78;
      g.beginPath();
      g.moveTo(o + 54, 10);
      g.lineTo(o, h / 2);
      g.lineTo(o + 54, h - 10);
      g.lineTo(o + 82, h - 10);
      g.lineTo(o + 28, h / 2);
      g.lineTo(o + 82, 10);
      g.fill();
    }
  });
  put("start", 1000, 110, (w, h) => {
    g.fillStyle = "#0b0d12";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) for (const s of [0, 1]) {
      g.fillStyle = (i + j) % 2 ? "#f2f4f6" : "#15181f";
      g.fillRect(s ? w - 168 + i * 28 : i * 28, j * 28, 28, 28);
    }
    text("РАЗРЯД", w / 2, h / 2 + 4, 92, "#ffb020", 900, 12);
  });
  put("stripe", 250, 60, (w, h) => {
    g.fillStyle = "#f2b705";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#15171b";
    for (let i = -1; i < 7; i++) {
      g.beginPath();
      g.moveTo(i * 50, h);
      g.lineTo(i * 50 + 25, h);
      g.lineTo(i * 50 + 55, 0);
      g.lineTo(i * 50 + 30, 0);
      g.fill();
    }
  });
  ["ПОРТ ВЕРМЕЛЬ", "ТЕРМИНАЛ 4", "ЦЕНТР", "НАБЕРЕЖНАЯ", "РУДНИК СОЛТО", "ЗАЛИВ ЭЛЬМ"].forEach((t, i) =>
    put("road" + i, 420, 120, (w, h) => {
      g.fillStyle = i < 4 ? "#0c3f8f" : "#0d5c3a";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "#f4f6f8";
      g.lineWidth = 5;
      g.strokeRect(6, 6, w - 12, h - 12);
      text(t + " ↑", w / 2, h / 2 + 3, fit(t + " ↑", w - 50, 54, 700), "#f4f6f8", 700);
    }),
  );
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return { tex: t, rects };
}
