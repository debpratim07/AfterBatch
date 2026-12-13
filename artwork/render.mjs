// Original two-colour festival editions. Only the resulting PNGs ship to the file store.
import { createCanvas } from "@napi-rs/canvas";
import { writeFileSync } from "node:fs";
for (const warm of [false, true]) {
  const sheet = createCanvas(1200, 1600),
    c = sheet.getContext("2d");
  c.scale(2, 2);
  const paper = "#fff1d0",
    night = "#151835",
    ink = warm ? night : "#163eb8",
    sky = warm ? "#ff613c" : ink,
    sun = warm ? paper : "#ff6936",
    type = warm ? night : paper;
  let seed = 37;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  function box(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function title(str, y, w, size, color, weight = 900) {
    c.font = weight + " " + size + 'px "Arial Black",Arial,sans-serif';
    c.fillStyle = color;
    c.save();
    c.translate(30, y);
    c.scale(w / c.measureText(str).width, 1);
    c.fillText(str, 0, 0);
    c.restore();
  }
  function disk(x, y, r, col) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = col;
    c.fill();
  }
  box(0, 0, 600, 800, sky);
  c.save();
  c.translate(0, warm ? 53 : 0);
  title(
    "INK & TIDE      /      DESIGN SOCIETY                         19–20 JUL     26",
    40,
    540,
    16,
    type,
    700,
  );
  box(30, 54, 540, 2, type);
  title("MONSOON", 166, 540, 139, type);
  title("PRESS FEST", 271, 540, 130, type);
  disk(warm ? 382 : 218, 492, 187, sun);
  for (let i = 0; i < 230; i++) {
    let x = random() * 656,
      y = 296 + random() * 340;
    c.strokeStyle = warm ? night : paper;
    c.lineWidth = 2.3;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x - 13, y + 28);
    c.stroke();
  }
  c.save();
  c.translate(303, 489);
  c.rotate(warm ? 0.18 : -0.17);
  c.strokeStyle = night;
  c.lineWidth = 11;
  c.beginPath();
  c.moveTo(0, -147);
  c.lineTo(0, 73);
  c.arc(-24, 73, 24, 0, Math.PI);
  c.stroke();
  for (let i = 0; i < 5; i++) {
    let x = -239 + i * 95.6;
    c.beginPath();
    c.moveTo(0, -136);
    c.quadraticCurveTo(x * 0.86, -136, x, 16);
    c.quadraticCurveTo(x + 48, -25, x + 95.6, 16);
    c.quadraticCurveTo((x + 95.6) * 0.86, -136, 0, -136);
    c.fillStyle = i % 2 ? (warm ? "#ff502e" : paper) : night;
    c.fill();
  }
  c.restore();
  for (let i = 0; i < 9; i++) {
    c.beginPath();
    c.moveTo(-50, 720);
    for (let x = -50; x <= 650; x += 2)
      c.lineTo(
        x,
        605 +
          i * 14 +
          16 * Math.sin(x / 56 + i * 0.28) +
          9 * Math.cos(x / 35 - i * 0.3),
      );
    c.lineTo(650, 740);
    c.closePath();
    c.fillStyle = i % 2 ? paper : night;
    c.fill();
  }
  box(0, 709, 600, 38, night);
  title(
    "SCREEN PRINT     +     ZINES     +     WORKSHOPS             /             HALL  03",
    731,
    540,
    14,
    paper,
    700,
  );
  c.restore();
  let edge = warm ? 0 : 747;
  box(0, edge, 600, 53, paper);
  title("WITH SUPPORT FROM", edge + 32, 146, 13, night, 700);
  disk(241, edge + 26, 11, night);
  disk(249, edge + 26, 8, paper);
  c.font = "900 19px Arial";
  c.fillStyle = night;
  c.fillText("Orbit", 264, edge + 33);
  box(395, edge + 16, 19, 19, night);
  c.fillText("Fold Paper Co.", 426, edge + 33);
  let img = c.getImageData(0, 0, 1200, 1600);
  for (let i = 0; i < img.data.length; i += 4) {
    let n =
      random() < 0.78 ? 0 : (random() - 0.5) * 34 + (random() < 0.013 ? 49 : 0);
    for (let j = 0; j < 3; j++) img.data[i + j] += n;
  }
  c.putImageData(img, 0, 0);
  writeFileSync(
    new URL(warm ? "v3.png" : "v2.png", import.meta.url),
    sheet.toBuffer("image/png"),
  );
}
