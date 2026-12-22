const audio = new HorrorAudio();
const HIGHSCORE_KEY = 'scp_001_prototype_highscore';

// Game State
const state = {
  level: 1,
  maxLevels: 7,
  score: 0,
  highScore: parseInt(localStorage.getItem(HIGHSCORE_KEY) || '0', 10),
  difficulty: 'normal',
  hasKey: false,
  battery: 100,
  energy: 100,
  blinkMeter: 100,
  flashlightOn: true,
  isBlinking: false,
  isRunning: false,
  isPaused: false,
  gameOver: false,
  cellSize: 4
};

function syncHighScore() {
  if (state.score > state.highScore) {
    state.highScore = state.score;
    localStorage.setItem(HIGHSCORE_KEY, String(state.highScore));
  }
  document.getElementById('hud-highscore').textContent = state.highScore;
  document.getElementById('menu-highscore').textContent = state.highScore;
  document.getElementById('pause-highscore').textContent = state.highScore;
  document.getElementById('status-highscore').textContent = state.highScore;
}
syncHighScore();

const difficultyConfig = {
  easy: { scpSpeed: 2.2, batteryDrain: 1.5, blinkDrain: 4.5 },
  normal: { scpSpeed: 3.1, batteryDrain: 2.4, blinkDrain: 6.5 },
  hard: { scpSpeed: 4.0, batteryDrain: 3.5, blinkDrain: 8.5 }
};

// Three.js Setup
const container = document.getElementById('game-container');
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x030305, 0.075);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 60);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
container.appendChild(renderer.domElement);

const ambientLight = new THREE.AmbientLight(0x262632, 0.45);
scene.add(ambientLight);

const flashlight = new THREE.SpotLight(0xfff5e4, 2.8, 26, Math.PI / 4.8, 0.45, 1);
flashlight.position.set(0, 0, 0);
camera.add(flashlight);
camera.add(flashlight.target);
flashlight.target.position.set(0, 0, -1);
scene.add(camera);

let mazeGrid = [];
let wallMeshes = [];
let items = [];
let exitDoor = null;
const scpMonster = createSCPPrototypeModel();
scene.add(scpMonster);

const player = {
  pos: new THREE.Vector3(4, 1.6, 4),
  yaw: Math.PI,
  pitch: 0,
  moveForward: 0,
  moveRight: 0,
  sprinting: false
};

function generateLevel(levelNum) {
  wallMeshes.forEach(m => scene.remove(m));
  items.forEach(i => scene.remove(i.mesh));
  if (exitDoor) scene.remove(exitDoor);

  wallMeshes = [];
  items = [];
  state.hasKey = false;
  state.gameOver = false;
  document.getElementById('hud-key').textContent = 'Belum Ada';
  document.getElementById('hud-key').style.color = '#f87171';

  const size = 11 + levelNum * 2;
  mazeGrid = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => (r === 0 || c === 0 || r === size - 1 || c === size - 1 ? 1 : 0))
  );

  for (let r = 2; r < size - 2; r += 2) {
    for (let c = 2; c < size - 2; c += 2) {
      mazeGrid[r][c] = 1;
      const dir = Math.floor(Math.random() * 4);
      if (dir === 0 && r > 2) mazeGrid[r - 1][c] = 1;
      if (dir === 1 && r < size - 3) mazeGrid[r + 1][c] = 1;
      if (dir === 2 && c > 2) mazeGrid[r][c - 1] = 1;
      if (dir === 3 && c < size - 3) mazeGrid[r][c + 1] = 1;
    }
  }

  // Ensure open starting corridors
  mazeGrid[1][1] = 0;
  mazeGrid[1][2] = 0;
  mazeGrid[1][3] = 0;
  mazeGrid[2][1] = 0;
  mazeGrid[3][1] = 0;
  mazeGrid[size - 2][size - 2] = 0;

  const wallGeo = new THREE.BoxGeometry(state.cellSize, 4, state.cellSize);
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x2c2c30, roughness: 0.88 });

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (mazeGrid[r][c] === 1) {
        const wall = new THREE.Mesh(wallGeo, wallMat);
        wall.position.set(c * state.cellSize, 2, r * state.cellSize);
        scene.add(wall);
        wallMeshes.push(wall);
      }
    }
  }

  const floorSize = size * state.cellSize;
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(floorSize, floorSize),
    new THREE.MeshStandardMaterial({ color: 0x19191d, roughness: 0.95 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(floorSize / 2 - state.cellSize / 2, 0, floorSize / 2 - state.cellSize / 2);
  scene.add(floor);
  wallMeshes.push(floor);

  exitDoor = new THREE.Mesh(
    new THREE.BoxGeometry(state.cellSize * 0.8, 3.4, state.cellSize * 0.8),
    new THREE.MeshStandardMaterial({ color: 0x16a34a, emissive: 0x052e16 })
  );
  exitDoor.position.set((size - 2) * state.cellSize, 1.7, (size - 2) * state.cellSize);
  scene.add(exitDoor);

  // Spawn player facing down +Z open corridor
  player.pos.set(1 * state.cellSize, 1.6, 1 * state.cellSize);
  player.yaw = Math.PI;
  player.pitch = 0;

  scpMonster.position.set((size - 2) * state.cellSize, 0, 1 * state.cellSize);

  const emptyCells = [];
  for (let r = 2; r < size - 1; r++) {
    for (let c = 2; c < size - 1; c++) {
      if (mazeGrid[r][c] === 0 && !(r === size - 2 && c === size - 2)) {
        emptyCells.push({ r, c });
      }
    }
  }
  emptyCells.sort(() => Math.random() - 0.5);

  if (emptyCells.length > 0) {
    const cell = emptyCells.pop();
    spawnItem('key', cell.c * state.cellSize, cell.r * state.cellSize, 0xfacc15);
  }

  const batteryCount = 2 + Math.floor(levelNum / 2);
  for (let i = 0; i < batteryCount && emptyCells.length > 0; i++) {
    const cell = emptyCells.pop();
    spawnItem('battery', cell.c * state.cellSize, cell.r * state.cellSize, 0x38bdf8);
  }

  const energyCount = 3 + levelNum;
  for (let i = 0; i < energyCount && emptyCells.length > 0; i++) {
    const cell = emptyCells.pop();
    spawnItem('energy', cell.c * state.cellSize, cell.r * state.cellSize, 0x22c55e);
  }
}

function spawnItem(type, x, z, colorHex) {
  const geo = type === 'key'
    ? new THREE.TorusGeometry(0.32, 0.1, 8, 16)
    : type === 'battery'
    ? new THREE.CylinderGeometry(0.18, 0.18, 0.45, 12)
    : new THREE.OctahedronGeometry(0.28, 0);

  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.65
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, 1.0, z);
  scene.add(mesh);
  items.push({ type, mesh });
}

function showNotification(msg) {
  const banner = document.getElementById('notification-banner');
  banner.textContent = msg;
  banner.classList.remove('hidden');
  clearTimeout(banner._timer);
  banner._timer = setTimeout(() => banner.classList.add('hidden'), 2800);
}

function triggerBlink() {
  if (state.isBlinking || state.isPaused) return;
  state.isBlinking = true;
  document.getElementById('blink-overlay').style.opacity = '1';
  setTimeout(() => {
    state.blinkMeter = 100;
    document.getElementById('blink-overlay').style.opacity = '0';
    state.isBlinking = false;
  }, 180);
}

function togglePause(forceState) {
  if (!state.isRunning || state.gameOver) return;
  state.isPaused = typeof forceState === 'boolean' ? forceState : !state.isPaused;
  const pauseOverlay = document.getElementById('pause-overlay');
  if (state.isPaused) {
    if (document.exitPointerLock) document.exitPointerLock();
    syncHighScore();
    pauseOverlay.classList.remove('hidden');
  } else {
    pauseOverlay.classList.add('hidden');
    container.focus();
    lastTime = performance.now();
  }
}

function checkWallCollision(x, z, radius = 0.35) {
  const half = state.cellSize / 2;
  const minCol = Math.floor((x + half - radius) / state.cellSize);
  const maxCol = Math.floor((x + half + radius) / state.cellSize);
  const minRow = Math.floor((z + half - radius) / state.cellSize);
  const maxRow = Math.floor((z + half + radius) / state.cellSize);

  for (let r = minRow; r <= maxRow; r++) {
    for (let c = minCol; c <= maxCol; c++) {
      if (mazeGrid[r] && mazeGrid[r][c] === 1) {
        return true;
      }
    }
  }
  return false;
}

const radarCanvas = document.getElementById('radar-canvas');
const radarCtx = radarCanvas.getContext('2d');

function drawRadar() {
  const w = radarCanvas.width;
  const h = radarCanvas.height;
  radarCtx.clearRect(0, 0, w, h);

  const scale = w / (mazeGrid.length * state.cellSize);
  const offset = (state.cellSize / 2) * scale;

  radarCtx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  for (let r = 0; r < mazeGrid.length; r++) {
    for (let c = 0; c < mazeGrid.length; c++) {
      if (mazeGrid[r][c] === 1) {
        radarCtx.fillRect(
          c * state.cellSize * scale,
          r * state.cellSize * scale,
          state.cellSize * scale,
          state.cellSize * scale
        );
      }
    }
  }

  items.forEach(item => {
    radarCtx.fillStyle = item.type === 'key' ? '#facc15' : item.type === 'battery' ? '#38bdf8' : '#22c55e';
    radarCtx.beginPath();
    radarCtx.arc(item.mesh.position.x * scale + offset, item.mesh.position.z * scale + offset, 2.5, 0, Math.PI * 2);
    radarCtx.fill();
  });

  if (exitDoor) {
    radarCtx.fillStyle = '#4ade80';
    radarCtx.fillRect(exitDoor.position.x * scale + offset - 3, exitDoor.position.z * scale + offset - 3, 6, 6);
  }

  radarCtx.fillStyle = '#ffffff';
  radarCtx.beginPath();
  radarCtx.arc(player.pos.x * scale + offset, player.pos.z * scale + offset, 3, 0, Math.PI * 2);
  radarCtx.fill();

  radarCtx.fillStyle = '#ef4444';
  radarCtx.beginPath();
  radarCtx.arc(scpMonster.position.x * scale + offset, scpMonster.position.z * scale + offset, 3.5, 0, Math.PI * 2);
  radarCtx.fill();
}

// Universal Keyboard Input (Code + Key)
const keys = {};
function handleKeyDown(e) {
  const k = e.key ? e.key.toLowerCase() : '';
  keys[e.code] = true;
  if (k) keys[k] = true;

  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }

  if ((e.code === 'KeyF' || k === 'f') && !state.isPaused) {
    state.flashlightOn = !state.flashlightOn;
    flashlight.visible = state.flashlightOn && state.battery > 0;
  }
  if (e.code === 'Space' || k === ' ') triggerBlink();
  if (e.code === 'KeyP' || e.code === 'Escape' || k === 'p') togglePause();
}

function handleKeyUp(e) {
  const k = e.key ? e.key.toLowerCase() : '';
  keys[e.code] = false;
  if (k) keys[k] = false;
}

window.addEventListener('keydown', handleKeyDown, { passive: false });
window.addEventListener('keyup', handleKeyUp);
document.addEventListener('keydown', handleKeyDown, { passive: false });
document.addEventListener('keyup', handleKeyUp);

window.addEventListener('blur', () => {
  for (const k in keys) keys[k] = false;
});

// Mouse Look + Drag Fallback on Desktop
let isMouseDragging = false;
let prevMouseX = 0;
let prevMouseY = 0;

renderer.domElement.addEventListener('mousedown', (e) => {
  if (!state.isRunning || state.isPaused) return;
  container.focus();
  isMouseDragging = true;
  prevMouseX = e.clientX;
  prevMouseY = e.clientY;
  if (renderer.domElement.requestPointerLock) {
    try {
      renderer.domElement.requestPointerLock();
    } catch (_) {}
  }
});

window.addEventListener('mouseup', () => {
  isMouseDragging = false;
});

document.addEventListener('mousemove', (e) => {
  if (!state.isRunning || state.isPaused) return;
  if (document.pointerLockElement === renderer.domElement) {
    player.yaw -= e.movementX * 0.0025;
    player.pitch = Math.max(-0.8, Math.min(0.8, player.pitch - e.movementY * 0.0025));
  } else if (isMouseDragging) {
    const dx = e.clientX - prevMouseX;
    const dy = e.clientY - prevMouseY;
    prevMouseX = e.clientX;
    prevMouseY = e.clientY;
    player.yaw -= dx * 0.004;
    player.pitch = Math.max(-0.8, Math.min(0.8, player.pitch - dy * 0.004));
  }
});

// Mobile Touch Controls
const joyZone = document.getElementById('joystick-zone');
const joyKnob = document.getElementById('joystick-knob');
let joyTouchId = null;
let lookTouchId = null;
let lastLookX = 0;

joyZone.addEventListener('touchstart', (e) => {
  e.preventDefault();
  joyTouchId = e.changedTouches[0].identifier;
}, { passive: false });

joyZone.addEventListener('touchmove', (e) => {
  e.preventDefault();
  for (let t of e.changedTouches) {
    if (t.identifier === joyTouchId) {
      const rect = joyZone.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const dx = Math.max(-35, Math.min(35, t.clientX - centerX));
      const dy = Math.max(-35, Math.min(35, t.clientY - centerY));
      joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      player.moveRight = dx / 35;
      player.moveForward = -dy / 35;
    }
  }
}, { passive: false });

joyZone.addEventListener('touchend', (e) => {
  for (let t of e.changedTouches) {
    if (t.identifier === joyTouchId) {
      joyTouchId = null;
      joyKnob.style.transform = 'translate(0px, 0px)';
      player.moveRight = 0;
      player.moveForward = 0;
    }
  }
});

renderer.domElement.addEventListener('touchstart', (e) => {
  const touch = e.changedTouches[0];
  lookTouchId = touch.identifier;
  lastLookX = touch.clientX;
}, { passive: true });

renderer.domElement.addEventListener('touchmove', (e) => {
  for (let t of e.changedTouches) {
    if (t.identifier === lookTouchId && state.isRunning && !state.isPaused) {
      const dx = t.clientX - lastLookX;
      lastLookX = t.clientX;
      player.yaw -= dx * 0.006;
    }
  }
}, { passive: true });

document.getElementById('btn-sprint').addEventListener('touchstart', () => { player.sprinting = true; });
document.getElementById('btn-sprint').addEventListener('touchend', () => { player.sprinting = false; });
document.getElementById('btn-flashlight').addEventListener('click', () => {
  if (state.isPaused) return;
  state.flashlightOn = !state.flashlightOn;
  flashlight.visible = state.flashlightOn && state.battery > 0;
});
document.getElementById('btn-blink').addEventListener('click', triggerBlink);
document.getElementById('btn-pause').addEventListener('click', () => togglePause(true));
document.getElementById('btn-resume').addEventListener('click', () => togglePause(false));
document.getElementById('btn-restart-menu').addEventListener('click', () => {
  state.isRunning = false;
  state.isPaused = false;
  document.getElementById('pause-overlay').classList.add('hidden');
  document.getElementById('hud').classList.add('hidden');
  document.getElementById('menu-overlay').classList.remove('hidden');
  syncHighScore();
});

let lastTime = performance.now();
let heartbeatTimer = 0;

function update(dt) {
  if (!state.isRunning || state.gameOver || state.isPaused) return;

  const cfg = difficultyConfig[state.difficulty];

  // Keyboard & Joystick movement
  let fwd = player.moveForward;
  let right = player.moveRight;
  if (keys['KeyW'] || keys['ArrowUp'] || keys['w']) fwd += 1;
  if (keys['KeyS'] || keys['ArrowDown'] || keys['s']) fwd -= 1;
  if (keys['KeyD'] || keys['ArrowRight'] || keys['d']) right += 1;
  if (keys['KeyA'] || keys['ArrowLeft'] || keys['a']) right -= 1;

  // Optional keyboard camera turn (Q / E)
  if (keys['KeyQ'] || keys['q']) player.yaw += 2.0 * dt;
  if (keys['KeyE'] || keys['e']) player.yaw -= 2.0 * dt;

  const wantsSprint = (keys['ShiftLeft'] || keys['ShiftRight'] || keys['shift'] || player.sprinting) && (fwd !== 0 || right !== 0);
  const canSprint = wantsSprint && state.energy > 5;

  if (canSprint) {
    state.energy = Math.max(0, state.energy - 18 * dt);
  } else {
    state.energy = Math.min(100, state.energy + 6 * dt);
  }

  const speed = canSprint ? 6.4 : 3.8;
  const sinY = Math.sin(player.yaw);
  const cosY = Math.cos(player.yaw);

  const vx = (-sinY * fwd + cosY * right) * speed * dt;
  const vz = (-cosY * fwd - sinY * right) * speed * dt;

  if (!checkWallCollision(player.pos.x + vx, player.pos.z)) player.pos.x += vx;
  if (!checkWallCollision(player.pos.x, player.pos.z + vz)) player.pos.z += vz;

  camera.position.copy(player.pos);
  camera.rotation.order = 'YXZ';
  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch;

  if (state.flashlightOn && state.battery > 0) {
    state.battery = Math.max(0, state.battery - cfg.batteryDrain * dt);
    if (state.battery === 0) flashlight.visible = false;
  }

  state.blinkMeter -= cfg.blinkDrain * dt;
  if (state.blinkMeter <= 0) {
    triggerBlink();
  }

  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i];
    item.mesh.rotation.y += 2 * dt;
    if (player.pos.distanceTo(item.mesh.position) < 1.45) {
      scene.remove(item.mesh);
      items.splice(i, 1);
      audio.playPickup(item.type);

      if (item.type === 'key') {
        state.hasKey = true;
        state.score += 250;
        document.getElementById('hud-key').textContent = 'TERSEDIA';
        document.getElementById('hud-key').style.color = '#4ade80';
        showNotification('Kunci Keluar Ditemukan! Menuju Pintu Hijau!');
      } else if (item.type === 'battery') {
        state.battery = Math.min(100, state.battery + 45);
        state.score += 100;
        if (state.flashlightOn) flashlight.visible = true;
        showNotification('+45% Baterai Senter & +100 Poin');
      } else if (item.type === 'energy') {
        state.energy = Math.min(100, state.energy + 50);
        state.score += 150;
        showNotification('+50% Energi & +150 Poin');
      }
      syncHighScore();
    }
  }

  if (exitDoor && player.pos.distanceTo(exitDoor.position) < 2.2) {
    if (state.hasKey) {
      state.isRunning = false;
      state.score += 500 * state.level;
      syncHighScore();
      if (document.exitPointerLock) document.exitPointerLock();

      const statusOverlay = document.getElementById('status-overlay');
      const title = document.getElementById('status-title');
      const msg = document.getElementById('status-message');
      const btn = document.getElementById('btn-next');

      if (state.level < state.maxLevels) {
        title.textContent = `LEVEL ${state.level} SELESAI!`;
        msg.textContent = `Skor Sementara: ${state.score}. Bersiap untuk Level ${state.level + 1}.`;
        btn.textContent = 'LEVEL BERIKUTNYA';
        btn.onclick = () => {
          state.level++;
          statusOverlay.classList.add('hidden');
          startLevel();
        };
      } else {
        title.textContent = 'MISI BERHASIL (7/7 LEVEL)';
        msg.textContent = `Anda berhasil kabur dari SCP-001! Total Skor Akhir: ${state.score}`;
        btn.textContent = 'MAIN LAGI';
        btn.onclick = () => {
          state.level = 1;
          state.score = 0;
          statusOverlay.classList.add('hidden');
          startLevel();
        };
      }
      statusOverlay.classList.remove('hidden');
      return;
    } else {
      showNotification('Pintu Terkunci! Cari Kunci Emas terlebih dahulu.');
    }
  }

  const toPlayer = new THREE.Vector3().subVectors(player.pos, scpMonster.position);
  toPlayer.y = 0;
  const distToPlayer = toPlayer.length();

  const forwardVec = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  forwardVec.y = 0;
  forwardVec.normalize();
  const dirToSCP = toPlayer.clone().normalize().negate();
  const lookingAtSCP = forwardVec.dot(dirToSCP) > 0.65 && !state.isBlinking && state.flashlightOn && state.battery > 0;

  const currentScpSpeed = lookingAtSCP
    ? cfg.scpSpeed * 0.25
    : state.isBlinking
    ? cfg.scpSpeed * 2.4
    : cfg.scpSpeed * (1 + state.level * 0.08);

  if (distToPlayer > 0.5) {
    toPlayer.normalize();
    const stepX = toPlayer.x * currentScpSpeed * dt;
    const stepZ = toPlayer.z * currentScpSpeed * dt;
    if (!checkWallCollision(scpMonster.position.x + stepX, scpMonster.position.z, 0.35)) {
      scpMonster.position.x += stepX;
    }
    if (!checkWallCollision(scpMonster.position.x, scpMonster.position.z + stepZ, 0.35)) {
      scpMonster.position.z += stepZ;
    }
    scpMonster.lookAt(player.pos.x, 0, player.pos.z);
  }

  if (distToPlayer < 12) {
    heartbeatTimer -= dt;
    if (heartbeatTimer <= 0) {
      audio.playHeartbeat();
      heartbeatTimer = Math.max(0.28, distToPlayer / 14);
    }
  }

  if (distToPlayer < 1.35) {
    state.gameOver = true;
    state.isRunning = false;
    syncHighScore();
    if (document.exitPointerLock) document.exitPointerLock();
    audio.playJumpscare();

    const jsOverlay = document.getElementById('jumpscare-overlay');
    jsOverlay.classList.remove('hidden');

    setTimeout(() => {
      jsOverlay.classList.add('hidden');
      const statusOverlay = document.getElementById('status-overlay');
      document.getElementById('status-title').textContent = 'ANDA TERTANGKAP!';
      document.getElementById('status-message').textContent = `SCP-001 menangkap Anda di Level ${state.level}. Skor: ${state.score}`;
      const btn = document.getElementById('btn-next');
      btn.textContent = 'ULANGI LEVEL';
      btn.onclick = () => {
        statusOverlay.classList.add('hidden');
        startLevel();
      };
      statusOverlay.classList.remove('hidden');
    }, 950);
    return;
  }

  document.getElementById('hud-level').textContent = state.level;
  document.getElementById('hud-score').textContent = state.score;
  document.getElementById('bar-battery').style.width = `${state.battery}%`;
  document.getElementById('bar-energy').style.width = `${state.energy}%`;
  document.getElementById('bar-blink').style.width = `${Math.max(0, state.blinkMeter)}%`;

  drawRadar();
}

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.1);
  lastTime = now;
  update(dt);
  renderer.render(scene, camera);
}

function startLevel() {
  state.battery = 100;
  state.energy = 100;
  state.blinkMeter = 100;
  state.flashlightOn = true;
  state.isPaused = false;
  flashlight.visible = true;
  generateLevel(state.level);
  state.isRunning = true;
  container.focus();
  lastTime = performance.now();
  showNotification('Gunakan WASD / Panah untuk bergerak, Klik layar / Q-E untuk menoleh');
}

document.getElementById('btn-start').addEventListener('click', () => {
  state.level = 1;
  state.score = 0;
  state.difficulty = document.getElementById('difficulty').value;
  document.getElementById('menu-overlay').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
  audio.startAmbient();
  startLevel();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

requestAnimationFrame(animate);
