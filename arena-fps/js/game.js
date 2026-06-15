import * as THREE from "three";

// ─── Constants ─────────────────────────────────────────────────────────────
const ARENA = 36;
const WALL_H = 5;
const PLAYER_H = 1.65;
const MOVE_SPEED = 9;
const TURN_SPEED = 2.4;
const MAX_HP = 100;
const FIRE_COOLDOWN = 0.35;
const BOT_FIRE_COOLDOWN = 0.9;
const BOT_DAMAGE = 12;
const PLAYER_DAMAGE = 25;
const BOT_SPEED = 5.5;
const BOT_CHASE_RANGE = 28;
const BOT_SHOOT_RANGE = 22;
const BOT_ACCURACY = 0.82;

// ─── DOM ─────────────────────────────────────────────────────────────────────
const startScreen = document.getElementById("start-screen");
const gameOverScreen = document.getElementById("game-over");
const startBtn = document.getElementById("start-btn");
const restartBtn = document.getElementById("restart-btn");
const resultTitle = document.getElementById("result-title");
const resultSubtitle = document.getElementById("result-subtitle");
const playerHealthEl = document.getElementById("player-health");
const enemyHealthEl = document.getElementById("enemy-health");
const playerHpText = document.getElementById("player-hp-text");
const enemyHpText = document.getElementById("enemy-hp-text");
const ammoEl = document.getElementById("ammo");
const crosshair = document.getElementById("crosshair");

// ─── Three.js core ───────────────────────────────────────────────────────────
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0c1018);
scene.fog = new THREE.Fog(0x0c1018, 20, 55);

const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 120);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

// ─── Lighting ────────────────────────────────────────────────────────────────
scene.add(new THREE.AmbientLight(0x404868, 0.55));

const sun = new THREE.DirectionalLight(0xfff0dd, 1.1);
sun.position.set(12, 22, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 60;
sun.shadow.camera.left = -30;
sun.shadow.camera.right = 30;
sun.shadow.camera.top = 30;
sun.shadow.camera.bottom = -30;
scene.add(sun);

const rim = new THREE.PointLight(0x38bdf8, 0.6, 50);
rim.position.set(-10, 8, -10);
scene.add(rim);

const rim2 = new THREE.PointLight(0xf87171, 0.45, 50);
rim2.position.set(10, 8, 10);
scene.add(rim2);

// ─── Arena geometry ──────────────────────────────────────────────────────────
const colliders = [];

function addCollider(mesh) {
  mesh.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(mesh);
  colliders.push({ mesh, box });
  return mesh;
}

function buildArena() {
  const floorGeo = new THREE.PlaneGeometry(ARENA, ARENA);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x1a2235,
    roughness: 0.85,
    metalness: 0.15,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const grid = new THREE.GridHelper(ARENA, ARENA, 0x2a3550, 0x1e2840);
  grid.position.y = 0.02;
  scene.add(grid);

  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x2d3a52,
    roughness: 0.7,
    metalness: 0.2,
  });

  const half = ARENA / 2;
  const walls = [
    { pos: [0, WALL_H / 2, -half], size: [ARENA, WALL_H, 0.6] },
    { pos: [0, WALL_H / 2, half], size: [ARENA, WALL_H, 0.6] },
    { pos: [-half, WALL_H / 2, 0], size: [0.6, WALL_H, ARENA] },
    { pos: [half, WALL_H / 2, 0], size: [0.6, WALL_H, ARENA] },
  ];

  for (const w of walls) {
    const geo = new THREE.BoxGeometry(...w.size);
    const mesh = new THREE.Mesh(geo, wallMat);
    mesh.position.set(...w.pos);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    addCollider(mesh);
  }

  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0x3b4f72,
    roughness: 0.65,
    metalness: 0.25,
  });

  const pillarPositions = [
    [-10, -10], [10, -10], [-10, 10], [10, 10],
    [0, -14], [0, 14], [-14, 0], [14, 0],
  ];

  for (const [x, z] of pillarPositions) {
    const geo = new THREE.BoxGeometry(2.2, 3.5, 2.2);
    const pillar = new THREE.Mesh(geo, pillarMat);
    pillar.position.set(x, 1.75, z);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    scene.add(pillar);
    addCollider(pillar);
  }

  const ceilingStripMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35 });
  for (let i = -1; i <= 1; i++) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(ARENA - 2, 0.15, 0.15), ceilingStripMat);
    strip.position.set(0, WALL_H - 0.3, i * 8);
    scene.add(strip);
  }
}

buildArena();

// ─── Weapon view model ───────────────────────────────────────────────────────
const weaponGroup = new THREE.Group();
const gunBody = new THREE.Mesh(
  new THREE.BoxGeometry(0.12, 0.1, 0.55),
  new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.35 })
);
gunBody.position.set(0.22, -0.18, -0.45);
weaponGroup.add(gunBody);

const gunBarrel = new THREE.Mesh(
  new THREE.BoxGeometry(0.06, 0.06, 0.35),
  new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.2 })
);
gunBarrel.position.set(0.22, -0.16, -0.78);
weaponGroup.add(gunBarrel);
camera.add(weaponGroup);
scene.add(camera);

// ─── Bot ─────────────────────────────────────────────────────────────────────
const bot = {
  group: new THREE.Group(),
  hp: MAX_HP,
  position: new THREE.Vector3(0, 0, 14),
  yaw: Math.PI,
  fireTimer: 0,
  wanderTarget: new THREE.Vector3(-8, 0, 8),
  strafeDir: 1,
  strafeTimer: 0,
  alive: true,
};

function createBotMesh() {
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5, metalness: 0.3 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.4, metalness: 0.4 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xfca5a5,
    emissive: 0xef4444,
    emissiveIntensity: 0.6,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.2, 0.55), bodyMat);
  body.position.y = 1.1;
  body.castShadow = true;
  bot.group.add(body);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), accentMat);
  head.position.y = 2.0;
  head.castShadow = true;
  bot.group.add(head);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.12), glowMat);
  visor.position.set(0, 2.0, 0.28);
  bot.group.add(visor);

  const gun = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.08, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 })
  );
  gun.position.set(0.35, 1.3, 0.45);
  gun.rotation.y = -0.2;
  bot.group.add(gun);

  bot.group.userData.hitbox = body;
  scene.add(bot.group);
}

createBotMesh();

// ─── Effects pool ────────────────────────────────────────────────────────────
const tracers = [];
const hitSparks = [];

function spawnTracer(from, to, color = 0xffdd44) {
  const geo = new THREE.BufferGeometry().setFromPoints([from.clone(), to.clone()]);
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 });
  const line = new THREE.Line(geo, mat);
  scene.add(line);
  tracers.push({ line, life: 0.08 });
}

function spawnSpark(pos) {
  const geo = new THREE.SphereGeometry(0.15, 6, 6);
  const mat = new THREE.MeshBasicMaterial({ color: 0xff8844, transparent: true, opacity: 1 });
  const spark = new THREE.Mesh(geo, mat);
  spark.position.copy(pos);
  scene.add(spark);
  hitSparks.push({ mesh: spark, life: 0.25 });
}

function flashCrosshair(hit) {
  crosshair.style.color = hit ? "#4ade80" : "#fff";
  crosshair.style.transform = hit ? "translate(-50%, -50%) scale(1.3)" : "translate(-50%, -50%) scale(1)";
  setTimeout(() => {
    crosshair.style.color = "rgba(255,255,255,0.85)";
    crosshair.style.transform = "translate(-50%, -50%) scale(1)";
  }, 80);
}

// ─── Game state ──────────────────────────────────────────────────────────────
const keys = {};
let playing = false;
let gameOver = false;
let playerHp = MAX_HP;
let playerFireTimer = 0;
let playerYaw = 0;
const playerPos = new THREE.Vector3(0, PLAYER_H, -12);
let clock = new THREE.Clock();

window.addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
    e.preventDefault();
  }
});
window.addEventListener("keyup", (e) => { keys[e.code] = false; });

// ─── Collision helpers ─────────────────────────────────────────────────────────
const playerRadius = 0.45;
const botRadius = 0.5;

function clampToArena(pos) {
  const limit = ARENA / 2 - 1.2;
  pos.x = THREE.MathUtils.clamp(pos.x, -limit, limit);
  pos.z = THREE.MathUtils.clamp(pos.z, -limit, limit);
}

function resolveCircleBox(pos, radius, box) {
  const closest = new THREE.Vector3(
    THREE.MathUtils.clamp(pos.x, box.min.x, box.max.x),
    pos.y,
    THREE.MathUtils.clamp(pos.z, box.min.z, box.max.z)
  );
  const dx = pos.x - closest.x;
  const dz = pos.z - closest.z;
  const distSq = dx * dx + dz * dz;
  if (distSq < radius * radius && distSq > 0.0001) {
    const dist = Math.sqrt(distSq);
    const push = (radius - dist) / dist;
    pos.x += dx * push;
    pos.z += dz * push;
  } else if (distSq <= 0.0001) {
    pos.x += radius;
  }
}

function resolveCollisions(pos, radius) {
  clampToArena(pos);
  for (const c of colliders) {
    c.box.setFromObject(c.mesh);
    resolveCircleBox(pos, radius, c.box);
  }
}

function lineOfSight(from, to) {
  const dir = to.clone().sub(from);
  const dist = dir.length();
  dir.normalize();
  const ray = new THREE.Raycaster(from, dir, 0.1, dist - 0.3);
  const hits = ray.intersectObjects(colliders.map((c) => c.mesh));
  return hits.length === 0;
}

// ─── Shooting ──────────────────────────────────────────────────────────────────
function shootFromPlayer() {
  if (playerFireTimer > 0) return;
  playerFireTimer = FIRE_COOLDOWN;
  ammoEl.textContent = "FIRING";

  weaponGroup.position.z = 0.06;
  setTimeout(() => { weaponGroup.position.z = 0; }, 60);

  const origin = camera.getWorldPosition(new THREE.Vector3());
  const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();

  const ray = new THREE.Raycaster(origin, dir, 0, 60);
  const botHits = ray.intersectObject(bot.group, true);

  let endPoint = origin.clone().add(dir.clone().multiplyScalar(40));

  if (botHits.length > 0 && bot.alive) {
    const hit = botHits[0];
    endPoint = hit.point.clone();
    bot.hp = Math.max(0, bot.hp - PLAYER_DAMAGE);
    updateHealthUI();
    spawnSpark(hit.point);
    flashCrosshair(true);
    bot.group.userData.hitbox.material.emissive = new THREE.Color(0xff0000);
    bot.group.userData.hitbox.material.emissiveIntensity = 0.8;
    setTimeout(() => {
      bot.group.userData.hitbox.material.emissiveIntensity = 0;
    }, 100);

    if (bot.hp <= 0) {
      bot.alive = false;
      bot.group.visible = false;
      endGame(true);
    }
  } else {
    flashCrosshair(false);
    const wallHits = ray.intersectObjects(colliders.map((c) => c.mesh));
    if (wallHits.length) endPoint = wallHits[0].point.clone();
  }

  spawnTracer(origin.clone().add(dir.clone().multiplyScalar(0.5)), endPoint, 0xffee88);
}

function botShoot() {
  if (!bot.alive || bot.fireTimer > 0) return;

  const botEye = bot.position.clone().add(new THREE.Vector3(0, 1.6, 0));
  const playerEye = playerPos.clone();
  if (!lineOfSight(botEye, playerEye)) return;

  const dist = botEye.distanceTo(playerEye);
  if (dist > BOT_SHOOT_RANGE) return;

  bot.fireTimer = BOT_FIRE_COOLDOWN;

  const aimDir = playerEye.clone().sub(botEye).normalize();
  const spread = (1 - BOT_ACCURACY) * 0.12;
  aimDir.x += (Math.random() - 0.5) * spread;
  aimDir.y += (Math.random() - 0.5) * spread * 0.5;
  aimDir.z += (Math.random() - 0.5) * spread;
  aimDir.normalize();

  const endPoint = botEye.clone().add(aimDir.clone().multiplyScalar(dist + 2));
  spawnTracer(botEye, endPoint, 0xff6666);

  const hitThreshold = 0.55 + (1 - BOT_ACCURACY) * dist * 0.02;
  const missDist = aimDir.clone().multiplyScalar(dist).add(botEye).distanceTo(playerEye);

  if (missDist < hitThreshold) {
    playerHp = Math.max(0, playerHp - BOT_DAMAGE);
    updateHealthUI();
    document.body.style.boxShadow = "inset 0 0 80px rgba(239,68,68,0.45)";
    setTimeout(() => { document.body.style.boxShadow = ""; }, 120);

    if (playerHp <= 0) endGame(false);
  }
}

// ─── Bot AI ────────────────────────────────────────────────────────────────────
function pickWanderTarget() {
  const margin = 6;
  bot.wanderTarget.set(
    THREE.MathUtils.randFloat(-ARENA / 2 + margin, ARENA / 2 - margin),
    0,
    THREE.MathUtils.randFloat(-ARENA / 2 + margin, ARENA / 2 - margin)
  );
}

function updateBot(dt) {
  if (!bot.alive) return;

  bot.fireTimer = Math.max(0, bot.fireTimer - dt);
  bot.strafeTimer -= dt;

  const toPlayer = playerPos.clone().sub(bot.position);
  toPlayer.y = 0;
  const distToPlayer = toPlayer.length();
  const canSee = lineOfSight(
    bot.position.clone().add(new THREE.Vector3(0, 1.6, 0)),
    playerPos.clone()
  );

  let moveDir = new THREE.Vector3();

  if (distToPlayer < BOT_CHASE_RANGE && canSee) {
    bot.yaw = Math.atan2(toPlayer.x, toPlayer.z);

    if (distToPlayer > 8) {
      moveDir.copy(toPlayer.normalize());
    } else if (bot.strafeTimer <= 0) {
      bot.strafeDir *= -1;
      bot.strafeTimer = 1.2 + Math.random();
    }

    if (distToPlayer <= 12) {
      const strafe = new THREE.Vector3(-toPlayer.z, 0, toPlayer.x).multiplyScalar(bot.strafeDir);
      moveDir.add(strafe.multiplyScalar(0.6));
    }

    if (distToPlayer < BOT_SHOOT_RANGE) botShoot();
  } else {
    const toWander = bot.wanderTarget.clone().sub(bot.position);
    toWander.y = 0;
    if (toWander.length() < 1.5) pickWanderTarget();
    else {
      moveDir.copy(toWander.normalize());
      bot.yaw = Math.atan2(toWander.x, toWander.z);
    }
  }

  if (moveDir.lengthSq() > 0) {
    moveDir.normalize().multiplyScalar(BOT_SPEED * dt);
    bot.position.add(moveDir);
    resolveCollisions(bot.position, botRadius);

    const sep = bot.position.clone().sub(playerPos);
    sep.y = 0;
    const sepDist = sep.length();
    if (sepDist < playerRadius + botRadius + 0.2 && sepDist > 0.001) {
      sep.normalize().multiplyScalar((playerRadius + botRadius + 0.2 - sepDist) * 0.5);
      bot.position.add(sep);
      playerPos.sub(sep);
    }
  }

  bot.group.position.copy(bot.position);
  bot.group.rotation.y = bot.yaw;
}

// ─── Player movement ───────────────────────────────────────────────────────────
function updatePlayer(dt) {
  if (keys.ArrowLeft) playerYaw += TURN_SPEED * dt;
  if (keys.ArrowRight) playerYaw -= TURN_SPEED * dt;

  camera.rotation.order = "YXZ";
  camera.rotation.y = playerYaw;
  camera.rotation.x = 0;

  const forward = new THREE.Vector3(Math.sin(playerYaw), 0, Math.cos(playerYaw));
  const move = new THREE.Vector3();

  if (keys.ArrowUp) move.add(forward);
  if (keys.ArrowDown) move.sub(forward);

  if (move.lengthSq() > 0) {
    move.normalize().multiplyScalar(MOVE_SPEED * dt);
    playerPos.add(move);
    resolveCollisions(playerPos, playerRadius);

    const sep = playerPos.clone().sub(bot.position);
    sep.y = 0;
    const sepDist = sep.length();
    if (bot.alive && sepDist < playerRadius + botRadius + 0.2 && sepDist > 0.001) {
      sep.normalize().multiplyScalar((playerRadius + botRadius + 0.2 - sepDist) * 0.5);
      playerPos.add(sep);
      bot.position.sub(sep);
    }
  }

  camera.position.copy(playerPos);

  playerFireTimer = Math.max(0, playerFireTimer - dt);
  if (keys.Space) shootFromPlayer();

  ammoEl.textContent = playerFireTimer > 0 ? "COOLDOWN" : "READY";
}

// ─── UI ────────────────────────────────────────────────────────────────────────
function updateHealthUI() {
  playerHealthEl.style.width = `${playerHp}%`;
  playerHpText.textContent = Math.ceil(playerHp);
  enemyHealthEl.style.width = `${bot.hp}%`;
  enemyHpText.textContent = Math.ceil(bot.hp);
}

function endGame(victory) {
  gameOver = true;
  playing = false;
  gameOverScreen.classList.remove("hidden", "victory", "defeat");
  gameOverScreen.classList.add(victory ? "victory" : "defeat");
  resultTitle.textContent = victory ? "VICTORY" : "DEFEATED";
  resultSubtitle.textContent = victory
    ? "The arena bot has been eliminated"
    : "The bot won this round — try again";
}

function resetGame() {
  playerHp = MAX_HP;
  playerFireTimer = 0;
  playerYaw = 0;
  playerPos.set(0, PLAYER_H, -12);
  camera.position.copy(playerPos);
  camera.rotation.set(0, 0, 0);

  bot.hp = MAX_HP;
  bot.alive = true;
  bot.group.visible = true;
  bot.position.set(0, 0, 14);
  bot.yaw = Math.PI;
  bot.fireTimer = 1.5;
  bot.group.position.copy(bot.position);
  bot.group.rotation.y = bot.yaw;
  pickWanderTarget();

  gameOver = false;
  playing = true;
  updateHealthUI();
  gameOverScreen.classList.add("hidden");
  startScreen.classList.add("hidden");
  clock = new THREE.Clock();
}

// ─── Effects update ────────────────────────────────────────────────────────────
function updateEffects(dt) {
  for (let i = tracers.length - 1; i >= 0; i--) {
    tracers[i].life -= dt;
    tracers[i].line.material.opacity = tracers[i].life / 0.08;
    if (tracers[i].life <= 0) {
      scene.remove(tracers[i].line);
      tracers[i].line.geometry.dispose();
      tracers[i].line.material.dispose();
      tracers.splice(i, 1);
    }
  }

  for (let i = hitSparks.length - 1; i >= 0; i--) {
    hitSparks[i].life -= dt;
    hitSparks[i].mesh.material.opacity = hitSparks[i].life / 0.25;
    hitSparks[i].mesh.scale.multiplyScalar(1 + dt * 3);
    if (hitSparks[i].life <= 0) {
      scene.remove(hitSparks[i].mesh);
      hitSparks[i].mesh.geometry.dispose();
      hitSparks[i].mesh.material.dispose();
      hitSparks.splice(i, 1);
    }
  }
}

// ─── Loop ──────────────────────────────────────────────────────────────────────
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (playing && !gameOver) {
    updatePlayer(dt);
    updateBot(dt);
  }

  updateEffects(dt);

  weaponGroup.position.y = -0.18 + Math.sin(clock.elapsedTime * 8) * 0.008;
  renderer.render(scene, camera);
}

startBtn.addEventListener("click", resetGame);
restartBtn.addEventListener("click", resetGame);

window.addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

updateHealthUI();
pickWanderTarget();
animate();
