import * as THREE from 'three';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';

let targetsData = [];
let scene, camera, renderer, controls;
let targets = [];
let hitboxes = [];
let particles = [];
let isPlaying = false;
let isScoped = false;
let clock = new THREE.Clock();

// Movement
let moveForward = false,
  moveBackward = false,
  moveLeft = false,
  moveRight = false;
const velocity = new THREE.Vector3();
const direction = new THREE.Vector3();

// DOM refs
const fileInput = document.getElementById('file-input');
const btnUploadFiles = document.getElementById('btn-upload-files');
const btnAddBots = document.getElementById('btn-add-bots');
const btnClear = document.getElementById('btn-clear');
const btnPlay = document.getElementById('play-btn');
const btnReturnMenu = document.getElementById('btn-return-menu');
const listCountEl = document.getElementById('list-count');
const targetListEl = document.getElementById('target-list');
const killFlashEl = document.getElementById('kill-flash');
const panicMsgEl = document.getElementById('panic-msg');
const scopeOverlayEl = document.getElementById('scope-overlay');
const controlsHintEl = document.getElementById('controls-hint');
const hudEl = document.getElementById('game-hud');
const hudCounterEl = document.getElementById('hud-counter');
const uiLayerEl = document.getElementById('ui-layer');

const btnSaveJson = document.getElementById('btn-save-json');
const btnLoadJson = document.getElementById('btn-load-json');
const jsonInput = document.getElementById('json-input');

// --- DATA / STORAGE ---

function loadFromStorage() {
  const stored = localStorage.getItem('sniperToonClear');
  if (stored) targetsData = JSON.parse(stored);
  updateUI();
}

function saveToStorage() {
  localStorage.setItem('sniperToonClear', JSON.stringify(targetsData));
  updateUI();
}

function handleFiles(files) {
  for (let i = 0; i < files.length; i++) addCharacter(files[i].name);
  saveToStorage();
}

function addRandomBots() {
  const names = [
    'Mickey_Silva.pdf',
    'Pato_Donald.pdf',
    'Pateta_Junior.pdf',
    'Minnie_Mouse.jpg',
    'Pluto_Dog.pdf'
  ];
  for (let i = 0; i < 5; i++)
    addCharacter(names[Math.floor(Math.random() * names.length)]);
  saveToStorage();
}

function addCharacter(name) {
  const isFemale =
    name.match(/(a|e|ie)(\.pdf|\.jpg)?$/i) || Math.random() > 0.5;

  targetsData.push({
    name,
    id: Date.now() + Math.random(),
    status: 'alive',
    isFemale,
    shirtColor: Math.random() * 0xffffff,
    pantsColor: Math.random() * 0x555555,
    skinColor: 0xffccaa,
    speed: 0.05 + Math.random() * 0.06, // mais rápido
    lane: (Math.random() - 0.5) * 35
  });
}

function clearData() {
  targetsData = [];
  saveToStorage();
}

function updateUI() {
  const active = targetsData.filter((t) => t.status === 'alive');
  listCountEl.textContent = active.length.toString();
  hudCounterEl.textContent = `ALVOS: ${active.length}`;
  btnPlay.disabled = active.length === 0;

  targetListEl.innerHTML = '';
  if (active.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'text-center text-white mt-10 italic';
    empty.textContent = 'Adicione personagens...';
    targetListEl.appendChild(empty);
    return;
  }

  active.forEach((t) => {
    const d = document.createElement('div');
    d.className = 'file-item';
    d.innerHTML = `<span class="${
      t.isFemale ? 'text-pink-400' : 'text-blue-400'
    } mr-2 text-lg">●</span> ${t.name}`;
    targetListEl.appendChild(d);
  });
}

// JSON helpers
function downloadJson() {
  const blob = new Blob([JSON.stringify(targetsData, null, 2)], {
    type: 'application/json'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'toon-sniper-save.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function loadJsonFromFile(file) {
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = JSON.parse(e.target.result);
      if (!Array.isArray(data)) throw new Error('JSON inválido');
      targetsData = data;
      saveToStorage();
    } catch (err) {
      alert('Erro ao ler JSON: ' + err.message);
    }
  };
  reader.readAsText(file);
}

// --- 3D SCENE ---

function init3D() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87ceeb);
  scene.fog = new THREE.Fog(0x87ceeb, 300, 1000);

  camera = new THREE.PerspectiveCamera(
    50,
    window.innerWidth / window.innerHeight,
    0.1,
    2000
  );
  camera.position.set(0, 40, 70);
  camera.lookAt(0, 5, -50);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  document.body.appendChild(renderer.domElement);

  const amb = new THREE.AmbientLight(0xffffff, 0.7);
  scene.add(amb);

  const sun = new THREE.DirectionalLight(0xffffff, 1.2);
  sun.position.set(100, 200, 100);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  scene.add(sun);

  controls = new PointerLockControls(camera, document.body);

  controls.addEventListener('lock', () => {
    // mouse travado, jogo continua
  });

  controls.addEventListener('unlock', () => {
    // apenas libera o mouse, não volta menu
  });

  document.addEventListener('keydown', (e) => {
    switch (e.code) {
      case 'KeyW':
        moveForward = true;
        break;
      case 'KeyA':
        moveLeft = true;
        break;
      case 'KeyS':
        moveBackward = true;
        break;
      case 'KeyD':
        moveRight = true;
        break;
    }
  });
  document.addEventListener('keyup', (e) => {
    switch (e.code) {
      case 'KeyW':
        moveForward = false;
        break;
      case 'KeyA':
        moveLeft = false;
        break;
      case 'KeyS':
        moveBackward = false;
        break;
      case 'KeyD':
        moveRight = false;
        break;
    }
  });

  document.addEventListener('mousedown', (e) => {
    if (e.target.tagName === 'BUTTON') return;
    if (!controls.isLocked) {
      if (isPlaying) controls.lock();
      return;
    }
    if (e.button === 0) shoot();
    else if (e.button === 2) toggleScope();
  });

  document.addEventListener('wheel', (e) => {
    if (!isPlaying) return;
    if (isScoped) {
      camera.fov = Math.max(
        3,
        Math.min(50, camera.fov + (e.deltaY > 0 ? 5 : -5))
      );
      camera.updateProjectionMatrix();
    }
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

function toggleScope() {
  if (!isPlaying) return;
  isScoped = !isScoped;
  if (isScoped) {
    camera.fov = 5;
    scopeOverlayEl.style.display = 'block';
  } else {
    camera.fov = 50;
    scopeOverlayEl.style.display = 'none';
  }
  camera.updateProjectionMatrix();
}

function startGame() {
  isPlaying = true;
  uiLayerEl.style.display = 'none';
  hudEl.style.display = 'block';
  controlsHintEl.style.display = 'block';
  generateWorld();
  controls.lock();
}

function returnToMenu() {
  isPlaying = false;
  uiLayerEl.style.display = 'flex';
  hudEl.style.display = 'none';
  controlsHintEl.style.display = 'none';
  scopeOverlayEl.style.display = 'none';
  controls.unlock();
  camera.fov = 50;
  camera.updateProjectionMatrix();
}

// --- WORLD ---

function generateWorld() {
  while (scene.children.length > 0) scene.remove(scene.children[0]);
  hitboxes = [];
  targets = [];
  particles = [];

  scene.add(new THREE.AmbientLight(0xffffff, 0.7));
  const sun = new THREE.DirectionalLight(0xffffff, 1.2);
  sun.position.set(50, 250, 50);
  sun.castShadow = true;
  scene.add(sun);

  const roadW = 50;
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(roadW, 2000),
    new THREE.MeshStandardMaterial({ color: 0x333333 })
  );
  road.rotation.x = -Math.PI / 2;
  road.receiveShadow = true;
  scene.add(road);

  const swW = 15;
  const swMat = new THREE.MeshStandardMaterial({ color: 0x999999 });
  const swL = new THREE.Mesh(new THREE.PlaneGeometry(swW, 2000), swMat);
  swL.rotation.x = -Math.PI / 2;
  swL.position.set(-roadW / 2 - swW / 2, 0.1, 0);
  swL.receiveShadow = true;
  scene.add(swL);
  const swR = new THREE.Mesh(new THREE.PlaneGeometry(swW, 2000), swMat);
  swR.rotation.x = -Math.PI / 2;
  swR.position.set(roadW / 2 + swW / 2, 0.1, 0);
  swR.receiveShadow = true;
  scene.add(swR);

  for (let z = -900; z < 900; z += 60) {
    createBuilding(-roadW / 2 - swW - 30, z);
    createBuilding(roadW / 2 + swW + 30, z);
  }

  spawnCharacters();
}

function createBuilding(x, z) {
  const h = 50 + Math.random() * 60;
  const mat = new THREE.MeshStandardMaterial({
    color: Math.random() > 0.5 ? 0xdddddd : 0xbbbbbb
  });
  const b = new THREE.Mesh(new THREE.BoxGeometry(50, h, 40), mat);
  b.position.set(x, h / 2, z);
  b.castShadow = true;
  b.receiveShadow = true;
  scene.add(b);

  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < h / 10; j++) {
      if (Math.random() > 0.3) {
        const win = new THREE.Mesh(
          new THREE.PlaneGeometry(6, 6),
          new THREE.MeshBasicMaterial({ color: 0x446688 })
        );
        win.position.set(
          x + (x < 0 ? 25.1 : -25.1),
          10 + j * 10,
          z - 10 + i * 12
        );
        win.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2;
        scene.add(win);
      }
    }
  }
}

// --- CHARACTERS ---

function spawnCharacters() {
  const active = targetsData.filter((t) => t.status === 'alive');
  active.forEach((data) => {
    const group = new THREE.Group();
    const s = 1.8;

    const skin = new THREE.MeshStandardMaterial({ color: data.skinColor });
    const shirt = new THREE.MeshStandardMaterial({ color: data.shirtColor });
    const pants = new THREE.MeshStandardMaterial({ color: data.pantsColor });
    const black = new THREE.MeshBasicMaterial({ color: 0x000000 });
    const white = new THREE.MeshBasicMaterial({ color: 0xffffff });

    const headGeo = new THREE.SphereGeometry(0.55 * s, 24, 24);
    const head = new THREE.Mesh(headGeo, skin);
    head.position.y = 3.2 * s;
    head.castShadow = true;
    group.add(head);

    const eyeGeo = new THREE.SphereGeometry(0.12 * s, 16, 16);
    const lEye = new THREE.Mesh(eyeGeo, white);
    lEye.position.set(-0.17 * s, 3.35 * s, 0.4 * s);
    group.add(lEye);
    const lPupil = new THREE.Mesh(
      new THREE.SphereGeometry(0.05 * s),
      black
    );
    lPupil.position.set(-0.17 * s, 3.37 * s, 0.5 * s);
    group.add(lPupil);

    const rEye = new THREE.Mesh(eyeGeo, white);
    rEye.position.set(0.17 * s, 3.35 * s, 0.4 * s);
    group.add(rEye);
    const rPupil = new THREE.Mesh(
      new THREE.SphereGeometry(0.05 * s),
      black
    );
    rPupil.position.set(0.17 * s, 3.37 * s, 0.5 * s);
    group.add(rPupil);

    const bodyGeo = new THREE.CylinderGeometry(0.4 * s, 0.45 * s, 1.1 * s, 16);
    const body = new THREE.Mesh(bodyGeo, shirt);
    body.position.y = 2.2 * s;
    body.castShadow = true;
    group.add(body);

    const armGeo = new THREE.CylinderGeometry(0.12 * s, 0.12 * s, 0.75 * s, 8);
    const lArm = new THREE.Mesh(armGeo, skin);
    lArm.position.set(-0.65 * s, 2.3 * s, 0);
    group.add(lArm);
    const rArm = new THREE.Mesh(armGeo, skin);
    rArm.position.set(0.65 * s, 2.3 * s, 0);
    group.add(rArm);

    const gloveGeo = new THREE.SphereGeometry(0.22 * s);
    const lGlove = new THREE.Mesh(gloveGeo, white);
    lGlove.position.set(0, -0.45 * s, 0);
    lArm.add(lGlove);
    const rGlove = new THREE.Mesh(gloveGeo, white);
    rGlove.position.set(0, -0.45 * s, 0);
    rArm.add(rGlove);

    const legGeo = new THREE.CylinderGeometry(0.16 * s, 0.16 * s, 0.9 * s, 8);
    const lLeg = new THREE.Mesh(legGeo, pants);
    lLeg.position.set(-0.25 * s, 1.2 * s, 0);
    group.add(lLeg);
    const rLeg = new THREE.Mesh(legGeo, pants);
    rLeg.position.set(0.25 * s, 1.2 * s, 0);
    group.add(rLeg);

    const shoeGeo = new THREE.BoxGeometry(0.3 * s, 0.22 * s, 0.55 * s);
    const lShoe = new THREE.Mesh(shoeGeo, black);
    lShoe.position.set(0, -0.5 * s, 0.15 * s);
    lLeg.add(lShoe);
    const rShoe = new THREE.Mesh(shoeGeo, black);
    rShoe.position.set(0, -0.5 * s, 0.15 * s);
    rLeg.add(rShoe);

    // female skirt
    if (data.isFemale) {
      const skirtGeo = new THREE.ConeGeometry(0.7 * s, 0.9 * s, 16);
      const skirt = new THREE.Mesh(skirtGeo, shirt);
      skirt.position.y = 1.7 * s;
      skirt.castShadow = true;
      group.add(skirt);
    }

    const hitGeo = new THREE.BoxGeometry(4, 7, 4);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const hitbox = new THREE.Mesh(hitGeo, hitMat);
    hitbox.position.y = 3.5;
    hitbox.userData = { isHitbox: true, parentGroup: group, dataId: data.id };
    group.add(hitbox);
    hitboxes.push(hitbox);

    const cvs = document.createElement('canvas');
    cvs.width = 1024;
    cvs.height = 128;
    const ctx = cvs.getContext('2d');
    ctx.font = 'bold 40px Arial';
    ctx.fillStyle = '#ffff00';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'black';
    ctx.shadowBlur = 6;
    ctx.lineWidth = 4;
    ctx.strokeText(data.name, 512, 100);
    ctx.fillText(data.name, 512, 100);
    const spr = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: new THREE.CanvasTexture(cvs),
        transparent: true,
        depthTest: false
      })
    );
    spr.scale.set(12, 1.5, 1);
    spr.position.y = 5.0 * s;
    spr.renderOrder = 999;
    group.add(spr);

    group.position.set(data.lane, 0, (Math.random() - 0.5) * 400);

    group.userData = {
      speed: data.speed * 40,
      dir: Math.random() > 0.5 ? 1 : -1,
      parts: { lLeg, rLeg, lArm, rArm },
      phase: Math.random() * 10,
      panic: 0
    };

    scene.add(group);
    targets.push(group);
  });
}

// --- SHOOT / PANIC ---

function shoot() {
  camera.rotation.x += 0.02;
  setTimeout(() => {
    camera.rotation.x -= 0.02;
  }, 80);

  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(0, 0), camera);
  const hits = ray.intersectObjects(hitboxes);

  if (hits.length > 0) {
    const hitObj = hits[0].object;
    kill(hitObj.userData.parentGroup, hitObj.userData.dataId);
  }
}

function kill(group, id) {
  killFlashEl.style.display = 'block';
  setTimeout(() => (killFlashEl.style.display = 'none'), 80);

  const idx = targetsData.findIndex((t) => t.id === id);
  if (idx > -1) {
    targetsData[idx].status = 'dead';
    saveToStorage();
  }

  triggerPanic(group.position);

  const count = 200;
  for (let i = 0; i < count; i++) {
    const isBone = Math.random() > 0.8;
    const color = isBone ? 0xeeeeee : 0xaa0000;
    const size = isBone ? 0.3 : 0.4;
    const geo = new THREE.BoxGeometry(size, size, size);
    const mat = new THREE.MeshBasicMaterial({ color });
    const p = new THREE.Mesh(geo, mat);
    p.position.copy(group.position);
    p.position.y += 2 + (Math.random() - 0.5);
    const vel = new THREE.Vector3(
      (Math.random() - 0.5) * 4,
      Math.random() * 5 + 2,
      (Math.random() - 0.5) * 4
    );
    scene.add(p);
    particles.push({ mesh: p, vel, life: 3.0 });
  }

  scene.remove(group);
  const hbIdx = hitboxes.findIndex((h) => h.userData.dataId === id);
  if (hbIdx > -1) hitboxes.splice(hbIdx, 1);
  const tIdx = targets.indexOf(group);
  if (tIdx > -1) targets.splice(tIdx, 1);
}

function triggerPanic(explosionPos) {
  panicMsgEl.style.display = 'block';
  setTimeout(() => (panicMsgEl.style.display = 'none'), 5000);

  targets.forEach((t) => {
    const dist = t.position.distanceTo(explosionPos);
    if (dist < 200) {
      t.userData.panic = 300; // 5 minutos
      const fleeDir = t.position.clone().sub(explosionPos).normalize();
      t.userData.dir = fleeDir.z > 0 ? 1 : -1;
    }
  });
}

// --- ANIMATE ---

function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();

  if (isPlaying) {
    const time = clock.getElapsedTime();

    velocity.x -= velocity.x * 10.0 * dt;
    velocity.z -= velocity.z * 10.0 * dt;
    direction.z = Number(moveForward) - Number(moveBackward);
    direction.x = Number(moveRight) - Number(moveLeft);
    direction.normalize();
    if (moveForward || moveBackward) velocity.z -= direction.z * 200.0 * dt;
    if (moveLeft || moveRight) velocity.x -= direction.x * 200.0 * dt;
    controls.moveRight(-velocity.x * dt);
    controls.moveForward(-velocity.z * dt);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.vel.y -= 0.15;
      p.mesh.position.add(p.vel);
      p.mesh.rotation.x += 0.1;
      p.life -= dt;
      if (p.mesh.position.y < 0) {
        p.mesh.position.y = 0;
        p.vel.y *= -0.5;
      }
      if (p.life <= 0) {
        scene.remove(p.mesh);
        particles.splice(i, 1);
      }
    }

    targets.forEach((t) => {
      const ud = t.userData;
      let speed = ud.speed;

      if (ud.panic > 0) {
        ud.panic -= dt;
        speed *= 4.0;
      }

      t.position.z += speed * dt * ud.dir;

      t.rotation.y = ud.dir > 0 ? 0 : Math.PI;

      if (t.position.z > 900) ud.dir = -1;
      if (t.position.z < -900) ud.dir = 1;

      const T = time * (ud.panic > 0 ? 30 : 10) + ud.phase;
      const amp = ud.panic > 0 ? 1.2 : 0.6;

      ud.parts.lLeg.rotation.x = Math.sin(T) * amp;
      ud.parts.rLeg.rotation.x = Math.sin(T + Math.PI) * amp;
      ud.parts.lArm.rotation.x = Math.sin(T + Math.PI) * amp;
      ud.parts.rArm.rotation.x = Math.sin(T) * amp;
    });
  }

  renderer.render(scene, camera);
}

// --- EVENTS / INIT ---

btnUploadFiles.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', (e) => {
  if (e.target.files && e.target.files.length) {
    handleFiles(e.target.files);
    fileInput.value = '';
  }
});

btnAddBots.addEventListener('click', () => addRandomBots());
btnClear.addEventListener('click', () => clearData());
btnPlay.addEventListener('click', () => startGame());
btnReturnMenu.addEventListener('click', () => returnToMenu());

btnSaveJson.addEventListener('click', () => downloadJson());
btnLoadJson.addEventListener('click', () => jsonInput.click());
jsonInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (file) loadJsonFromFile(file);
  jsonInput.value = '';
});

init3D();
loadFromStorage();
animate();
