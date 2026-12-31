(() => {
  "use strict";

  const canvas = document.getElementById("canvas");
  const ctx = canvas.getContext("2d");
  const menu = document.getElementById("menu");
  const gameOver = document.getElementById("gameOver");
  const hud = document.getElementById("hud");
  const controls = document.getElementById("controls");
  const speedEl = document.getElementById("speed");
  const distanceEl = document.getElementById("distance");
  const finalDistanceEl = document.getElementById("finalDistance");
  const bestEl = document.getElementById("best");

  let width = 0;
  let height = 0;
  let dpr = 1;
  let running = false;
  let crashed = false;
  let lastTime = 0;
  let roadOffset = 0;
  let playerX = 0;
  let speed = 0;
  let distance = 0;
  let steer = 0;
  let traffic = [];
  let roadside = [];
  let particles = [];
  let best = Number(localStorage.getItem("redline-best") || 0);
  bestEl.textContent = `${best.toFixed(1)} KM`;

  const keys = { left: false, right: false };

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function reset() {
    roadOffset = 0;
    playerX = 0;
    speed = 0;
    distance = 0;
    steer = 0;
    crashed = false;
    traffic = [
      { z: .62, lane: -1, color: "#e5e5e5" },
      { z: 1.08, lane: 1, color: "#242424" },
      { z: 1.58, lane: 0, color: "#ff2317" }
    ];
    roadside = [];
    particles = [];
  }

  function start() {
    reset();
    running = true;
    menu.hidden = true;
    gameOver.hidden = true;
    hud.hidden = false;
    controls.hidden = false;
    lastTime = performance.now();
  }

  function endRace() {
    running = false;
    crashed = true;
    controls.hidden = true;
    hud.hidden = true;
    if (distance > best) {
      best = distance;
      localStorage.setItem("redline-best", String(best));
      bestEl.textContent = `${best.toFixed(1)} KM`;
    }
    finalDistanceEl.textContent = `${distance.toFixed(1)} KM`;
    gameOver.hidden = false;
  }

  function roadWidthAt(y) {
    const horizon = height * .31;
    const t = Math.max(0, Math.min(1, (y - horizon) / (height - horizon)));
    return width * (.09 + t * .72);
  }

  function roadCenterAt(y) {
    const horizon = height * .31;
    const t = Math.max(0, Math.min(1, (y - horizon) / (height - horizon)));
    const curve = Math.sin(roadOffset * .0017) * width * .055 * t +
      Math.sin(roadOffset * .00063 + 1.4) * width * .035 * t;
    return width * .5 + curve;
  }

  function polygon(points, fill) {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function drawSky() {
    const horizon = height * .31;
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, "#050505");
    sky.addColorStop(.7, "#24100f");
    sky.addColorStop(1, "#7a241d");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, horizon);

    ctx.fillStyle = "rgba(255,70,45,.13)";
    ctx.beginPath();
    ctx.arc(width * .72, horizon * .58, Math.min(width, height) * .09, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#090909";
    for (let i = 0; i < 15; i++) {
      const x = ((i * 137.4 + roadOffset * .08) % (width + 180)) - 90;
      const base = horizon - 4;
      const buildingHeight = 20 + (i * 43 % 62);
      ctx.fillRect(x, base - buildingHeight, 70 + (i % 4) * 18, buildingHeight);
    }
  }

  function drawRoad() {
    const horizon = height * .31;
    ctx.fillStyle = "#151915";
    ctx.fillRect(0, horizon, width, height - horizon);

    const segments = 36;
    for (let i = segments - 1; i >= 0; i--) {
      const y1 = horizon + ((i / segments) ** 1.72) * (height - horizon);
      const y2 = horizon + (((i + 1) / segments) ** 1.72) * (height - horizon);
      const c1 = roadCenterAt(y1);
      const c2 = roadCenterAt(y2);
      const w1 = roadWidthAt(y1);
      const w2 = roadWidthAt(y2);
      const stripe = (Math.floor((roadOffset / 65) + i) % 2) === 0;

      polygon([[0, y1], [c1 - w1 * .5, y1], [c1 - w1 * .5, y2], [0, y2]], stripe ? "#171917" : "#1b1d1b");
      polygon([[c1 + w1 * .5, y1], [width, y1], [width, y2], [c1 + w2 * .5, y2]], stripe ? "#171917" : "#1b1d1b");

      polygon([[c1 - w1 * .5, y1], [c1 - w1 * .44, y1], [c1 - w2 * .44, y2], [c1 - w2 * .5, y2]], "#ff2317");
      polygon([[c1 + w1 * .44, y1], [c1 + w1 * .5, y1], [c1 + w2 * .5, y2], [c1 + w2 * .44, y2]], "#f2f0e8");

      const roadColor = (i + Math.floor(roadOffset / 90)) % 2 ? "#171717" : "#1d1d1d";
      polygon([[c1 - w1 * .44, y1], [c1 + w1 * .44, y1], [c1 + w2 * .44, y2], [c1 - w2 * .44, y2]], roadColor);

      if (Math.floor(roadOffset / 95 + i) % 3 === 0) {
        ctx.fillStyle = "rgba(255,255,255,.72)";
        for (const lane of [-1 / 3, 1 / 3]) {
          ctx.beginPath();
          ctx.moveTo(c1 + w1 * lane - w1 * .012, y1);
          ctx.lineTo(c1 + w1 * lane + w1 * .012, y1);
          ctx.lineTo(c2 + w2 * lane + w2 * .012, y2);
          ctx.lineTo(c2 + w2 * lane - w2 * .012, y2);
          ctx.fill();
        }
      }
    }
  }

  function drawLight(x, y, size, color) {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, size * 2);
    glow.addColorStop(0, color);
    glow.addColorStop(.18, color);
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, size * 2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawCar(cx, cy, scale, color, player = false) {
    const carW = 72 * scale;
    const carH = 118 * scale;
    ctx.save();
    ctx.translate(cx, cy);
    if (player) ctx.rotate(steer * .075);

    ctx.fillStyle = "rgba(0,0,0,.45)";
    ctx.beginPath();
    ctx.ellipse(0, carH * .42, carW * .62, carH * .16, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#050505";
    ctx.fillRect(-carW * .57, carH * .14, carW * .15, carH * .42);
    ctx.fillRect(carW * .42, carH * .14, carW * .15, carH * .42);

    const body = ctx.createLinearGradient(-carW * .5, 0, carW * .5, 0);
    body.addColorStop(0, player ? "#790700" : shade(color, -.45));
    body.addColorStop(.18, player ? "#ea1c12" : color);
    body.addColorStop(.52, player ? "#ff3023" : shade(color, .16));
    body.addColorStop(.82, player ? "#bd1008" : shade(color, -.18));
    body.addColorStop(1, "#380400");
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-carW * .42, -carH * .48);
    ctx.lineTo(carW * .42, -carH * .48);
    ctx.lineTo(carW * .54, carH * .38);
    ctx.quadraticCurveTo(carW * .48, carH * .52, carW * .28, carH * .54);
    ctx.lineTo(-carW * .28, carH * .54);
    ctx.quadraticCurveTo(-carW * .48, carH * .52, -carW * .54, carH * .38);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#090909";
    ctx.beginPath();
    ctx.moveTo(-carW * .29, -carH * .34);
    ctx.lineTo(carW * .29, -carH * .34);
    ctx.lineTo(carW * .36, -carH * .05);
    ctx.lineTo(-carW * .36, -carH * .05);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = player ? "#ffb3a7" : "#ff3b28";
    ctx.fillRect(-carW * .38, carH * .38, carW * .19, carH * .075);
    ctx.fillRect(carW * .19, carH * .38, carW * .19, carH * .075);
    ctx.restore();

    if (player) {
      drawLight(cx - carW * .29, cy + carH * .42, carW * .09, "rgba(255,45,24,.45)");
      drawLight(cx + carW * .29, cy + carH * .42, carW * .09, "rgba(255,45,24,.45)");
    }
  }

  function shade(hex, amount) {
    if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
    const num = parseInt(hex.slice(1), 16);
    const r = Math.max(0, Math.min(255, (num >> 16) + 255 * amount));
    const g = Math.max(0, Math.min(255, ((num >> 8) & 255) + 255 * amount));
    const b = Math.max(0, Math.min(255, (num & 255) + 255 * amount));
    return `rgb(${r},${g},${b})`;
  }

  function drawRoadside() {
    const horizon = height * .31;
    const count = 12;
    for (let i = 0; i < count; i++) {
      const p = ((i / count + (roadOffset % 1000) / 1000) % 1);
      const y = horizon + p ** 2.1 * (height - horizon);
      const center = roadCenterAt(y);
      const roadW = roadWidthAt(y);
      const scale = .12 + p * 1.1;
      for (const side of [-1, 1]) {
        const x = center + side * roadW * (.62 + side * .03);
        ctx.fillStyle = "#080808";
        ctx.fillRect(x - 2 * scale, y - 34 * scale, 4 * scale, 34 * scale);
        ctx.fillStyle = i % 2 ? "#ff2317" : "#e8e6dc";
        ctx.fillRect(x - 5 * scale, y - 38 * scale, 10 * scale, 5 * scale);
      }
    }
  }

  function spawnTraffic() {
    const maxZ = Math.max(...traffic.map(car => car.z), 0);
    if (maxZ > 2.25) {
      const lane = [-1, 0, 1][Math.floor(Math.random() * 3)];
      traffic.push({
        z: 2.7 + Math.random() * .7,
        lane,
        color: ["#eee","#202020","#ff2317","#555"][Math.floor(Math.random() * 4)]
      });
    }
  }

  function update(dt) {
    if (!running) return;
    const seconds = Math.min(dt / 1000, .04);
    steer = (keys.left ? -1 : 0) + (keys.right ? 1 : 0);
    playerX += steer * seconds * (.95 + speed / 180);
    playerX = Math.max(-.72, Math.min(.72, playerX));

    const targetSpeed = crashed ? 0 : 155;
    speed += (targetSpeed - speed) * seconds * 1.2;
    roadOffset += speed * seconds * 5;
    distance += speed * seconds / 3600 * 100;

    for (const car of traffic) car.z -= speed * seconds * .018;
    traffic = traffic.filter(car => car.z > -.05);
    spawnTraffic();

    const playerY = height * .82;
    for (const car of traffic) {
      if (car.z > -.03 && car.z < .12) {
        const laneGap = Math.abs(playerX - car.lane * .48);
        if (laneGap < .27) {
          crashed = true;
          for (let i = 0; i < 25; i++) {
            particles.push({
              x: width * (.5 + playerX * .32),
              y: playerY,
              vx: (Math.random() - .5) * 240,
              vy: (Math.random() - .8) * 180,
              life: 1
            });
          }
          setTimeout(endRace, 450);
        }
      }
    }

    speedEl.textContent = Math.round(speed * 1.18);
    distanceEl.textContent = `${distance.toFixed(1)} KM`;
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    drawSky();
    drawRoad();
    drawRoadside();

    const sorted = [...traffic].sort((a, b) => b.z - a.z);
    for (const car of sorted) {
      if (car.z <= 0 || car.z > 2.8) continue;
      const t = 1 - Math.min(car.z, 2.8) / 2.8;
      const y = height * .31 + t ** 2.1 * (height - height * .31);
      const scale = .12 + t * 1.05;
      const center = roadCenterAt(y) + car.lane * roadWidthAt(y) * .27;
      drawCar(center, y - 35 * scale, scale, car.color, false);
    }

    const playerY = height * .82;
    const playerCenter = width * .5 + playerX * width * .32;
    drawCar(playerCenter, playerY, Math.max(.75, Math.min(1.18, width / 900)), "#ff2317", true);

    for (const particle of particles) {
      particle.life -= .025;
      particle.x += particle.vx / 60;
      particle.y += particle.vy / 60;
      ctx.fillStyle = `rgba(255,${Math.round(70 + particle.life * 170)},20,${particle.life})`;
      ctx.fillRect(particle.x, particle.y, 5, 5);
    }
    particles = particles.filter(particle => particle.life > 0);
  }

  function loop(time) {
    update(time - lastTime);
    lastTime = time;
    draw();
    requestAnimationFrame(loop);
  }

  function bindHold(id, key) {
    const button = document.getElementById(id);
    const down = event => {
      event.preventDefault();
      keys[key] = true;
    };
    const up = event => {
      event.preventDefault();
      keys[key] = false;
    };
    button.addEventListener("pointerdown", down);
    button.addEventListener("pointerup", up);
    button.addEventListener("pointercancel", up);
    button.addEventListener("pointerleave", up);
  }

  document.getElementById("start").addEventListener("click", start);
  document.getElementById("restart").addEventListener("click", start);
  bindHold("left", "left");
  bindHold("right", "right");

  window.addEventListener("keydown", event => {
    if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") keys.left = true;
    if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") keys.right = true;
    if ((event.key === "Enter" || event.key === " ") && !running) start();
  });
  window.addEventListener("keyup", event => {
    if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") keys.left = false;
    if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") keys.right = false;
  });
  window.addEventListener("resize", resize);

  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
  }

  resize();
  reset();
  draw();
  requestAnimationFrame(loop);
})();
