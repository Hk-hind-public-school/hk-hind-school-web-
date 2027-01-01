/* Seamless Interactive 3D School Campus — H.K. Hind Public School (Three.js r170 ES Module) */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/environments/RoomEnvironment.js';

const container = document.getElementById('school-3d-canvas');
if (container) {
  initSchool3D(container);
}

function initSchool3D(mount) {
  const wrap = document.getElementById('campus-3d-wrap') || mount.parentElement;
  const toggleBtn = document.getElementById('campus-3d-toggle');

  const isSoftwareGl = (() => {
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) || '');
      const lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  })();

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, alpha: true, powerPreference: 'high-performance' });
  } catch {
    mount.innerHTML = '<div class="campus-3d-loading">Campus preview unavailable on this browser.</div>';
    return;
  }

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  mount.innerHTML = '';
  mount.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  // Transparent background — shares the exact same live website sky behind it!

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(36, Math.max(1, mount.clientWidth) / Math.max(1, mount.clientHeight), 0.3, 180);
  const DEFAULT_CAM = new THREE.Vector3(0.8, 7.6, 30.8);
  const DEFAULT_TARGET = new THREE.Vector3(0, 3.2, 2.0);
  camera.position.copy(DEFAULT_CAM);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(DEFAULT_TARGET);
  controls.enabled = false; // Default locked so website scrolls smoothly!
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.minDistance = 12;
  controls.maxDistance = 44;
  controls.minPolarAngle = 0.22;
  controls.maxPolarAngle = Math.PI / 2 - 0.04;
  controls.update();

  let is3DActive = false;
  let camResetting = false;

  function set3DActive(active) {
    is3DActive = !!active;
    controls.enabled = is3DActive;
    if (wrap) wrap.classList.toggle('is-3d-active', is3DActive);
    if (toggleBtn) {
      toggleBtn.classList.toggle('is-active', is3DActive);
      toggleBtn.textContent = is3DActive ? 'Exit 3D view' : 'Tap for 3D view';
    }
    if (!is3DActive) camResetting = true;
  }

  // Click / Tap campus once to activate 3D orbit view (no hijack on scroll!)
  let downX = 0, downY = 0;
  mount.addEventListener('pointerdown', (e) => {
    downX = e.clientX; downY = e.clientY;
  });
  mount.addEventListener('pointerup', (e) => {
    if (!is3DActive && Math.hypot(e.clientX - downX, e.clientY - downY) < 10) {
      set3DActive(true);
    }
  });
  if (toggleBtn) {
    toggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      set3DActive(!is3DActive);
    });
  }
  controls.addEventListener('start', () => { camResetting = false; });

  renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); });

  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  function makeCanvasTex(w, h, draw, repeatX = 1, repeatY = 1) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d');
    draw(ctx, w, h);
    const tx = new THREE.CanvasTexture(cv);
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.anisotropy = maxAniso;
    if (repeatX > 1 || repeatY > 1) {
      tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
      tx.repeat.set(repeatX, repeatY);
    }
    return tx;
  }

  // Soft radial alpha mask so ground lawn melts smoothly into the website sky!
  const groundAlphaTex = makeCanvasTex(256, 256, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, w * 0.24, w / 2, h / 2, w * 0.5);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.72, '#ffffff');
    g.addColorStop(1, '#000000');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

  const grassTex = makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#4e8a42';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 3800; i++) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(130,198,90,0.28)' : i % 2 === 0 ? 'rgba(38,82,36,0.26)' : 'rgba(160,210,112,0.2)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 2, 4 + Math.random() * 4);
    }
  }, 10, 10);

  const pavingTex = makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, w, h);
    const bw = 64, bh = 32;
    for (let r = 0; r < h / bh; r++) {
      for (let c = -1; c < w / bw + 1; c++) {
        const ox = (r % 2) * (bw / 2);
        ctx.fillStyle = ((r + c) % 2 === 0) ? '#dce2ea' : '#cfd7e2';
        ctx.fillRect(c * bw + ox + 1.5, r * bh + 1.5, bw - 3, bh - 3);
      }
    }
  }, 6, 8);

  const plasterTex = makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#faf4e9';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(205,190,165,0.2)' : 'rgba(255,255,255,0.3)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 3, 2);
    }
    ctx.fillStyle = 'rgba(7,39,84,0.05)';
    for (let y = 0; y < h; y += 64) ctx.fillRect(0, y, w, 1);
  }, 4, 2);

  const brickTex = makeCanvasTex(256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#e2d7c5';
    ctx.fillRect(0, 0, w, h);
    for (let r = 0; r < 8; r++) {
      for (let c = -1; c < 6; c++) {
        const ox = (r % 2) * 24;
        ctx.fillStyle = (r + c) % 3 === 0 ? '#a8513c' : (r + c) % 2 === 0 ? '#b75f48' : '#9c4835';
        ctx.fillRect(c * 48 + ox + 2, r * 16 + 2, 44, 12);
      }
    }
  }, 6, 1);

  // High-res signboards with generous padding so "H.K. HIND PUBLIC SCHOOL" NEVER cuts off!
  function createSignTex(line1, line2) {
    return makeCanvasTex(1024, 200, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#051c3d');
      g.addColorStop(0.5, '#0a3168');
      g.addColorStop(1, '#051c3d');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 10;
      ctx.strokeRect(12, 12, w - 24, h - 24);
      ctx.strokeStyle = 'rgba(253,224,71,0.45)';
      ctx.lineWidth = 3;
      ctx.strokeRect(24, 24, w - 48, h - 48);
      ctx.fillStyle = '#fef3c7';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 58px Georgia, serif';
      ctx.fillText(line1, w / 2, line2 ? h / 2 - 20 : h / 2);
      if (line2) {
        ctx.fillStyle = '#fbbf24';
        ctx.font = '700 28px system-ui, sans-serif';
        ctx.fillText(line2, w / 2, h / 2 + 42);
      }
    });
  }

  const buildingSignTex = createSignTex('H.K. HIND PUBLIC SCHOOL', 'LEARN  •  GROW  •  EXCEL');
  const gateSignTex = createSignTex('H.K. HIND PUBLIC SCHOOL', 'VIDHIPUR  ·  BISAWAR  ·  HATHRAS');

  // Soft radial glow sprite texture for realistic luminous night lights!
  const glowSpriteTex = makeCanvasTex(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,252,225,1)');
    g.addColorStop(0.24, 'rgba(255,214,102,0.85)');
    g.addColorStop(0.55, 'rgba(255,155,48,0.28)');
    g.addColorStop(1, 'rgba(255,130,30,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

  // Materials
  const grassMat = new THREE.MeshStandardMaterial({
    map: grassTex,
    alphaMap: groundAlphaTex,
    transparent: true,
    roughness: 0.94,
    metalness: 0.0,
    depthWrite: true,
  });
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.86, metalness: 0.04 });
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72, metalness: 0.04 });
  const pavingMat = new THREE.MeshStandardMaterial({ map: pavingTex, roughness: 0.45, metalness: 0.08 });
  const plasterMat = new THREE.MeshStandardMaterial({ map: plasterTex, roughness: 0.86, metalness: 0.0, envMapIntensity: 0.2 });
  const wingTrimMat = new THREE.MeshStandardMaterial({ color: 0x072754, roughness: 0.62, metalness: 0.08, envMapIntensity: 0.35 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.28, metalness: 0.78 });
  const marbleMat = new THREE.MeshPhysicalMaterial({ color: 0xf1f5f9, roughness: 0.28, metalness: 0.04, clearcoat: 0.4, clearcoatRoughness: 0.28 });
  const brickMat = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.9, metalness: 0.0, envMapIntensity: 0.15 });
  const darkIronMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.75 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b3f1d, roughness: 0.74, metalness: 0.02, envMapIntensity: 0.18 });
  const windowGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x87cefa,
    roughness: 0.12,
    metalness: 0.3,
    reflectivity: 0.85,
    clearcoat: 0.9,
    emissive: new THREE.Color(0xffbd59),
    emissiveIntensity: 0,
  });
  // Strictly matte painted boards — ZERO harsh glare or plastic light reflection!
  const signMat = new THREE.MeshStandardMaterial({
    map: buildingSignTex,
    roughness: 0.98,
    metalness: 0.0,
    envMapIntensity: 0.03,
    emissiveMap: buildingSignTex,
    emissive: new THREE.Color(0xfff1c1),
    emissiveIntensity: 0.04,
  });
  const gateSignMat = new THREE.MeshStandardMaterial({
    map: gateSignTex,
    roughness: 0.98,
    metalness: 0.0,
    envMapIntensity: 0.03,
    emissiveMap: gateSignTex,
    emissive: new THREE.Color(0xfff4c7),
    emissiveIntensity: 0.05,
  });
  const lampGlobeMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    roughness: 0.15,
    emissive: new THREE.Color(0xffcc5c),
    emissiveIntensity: 0,
  });

  // Seamless soft-edged Campus Ground & Road
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(54, 48), grassMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, 3);
  ground.receiveShadow = true;
  scene.add(ground);

  const plaza = new THREE.Mesh(new THREE.BoxGeometry(20, 0.08, 12.2), pavingMat);
  plaza.position.set(0, 0.04, 3.6);
  plaza.receiveShadow = true;
  scene.add(plaza);

  const driveway = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.09, 9.6), pavingMat);
  driveway.position.set(0, 0.045, 10.6);
  driveway.receiveShadow = true;
  scene.add(driveway);

  // Sidewalk strip + Road along front of campus
  const sidewalk = new THREE.Mesh(new THREE.BoxGeometry(36, 0.08, 1.3), sidewalkMat);
  sidewalk.position.set(0, 0.04, 14.3);
  sidewalk.receiveShadow = true;
  scene.add(sidewalk);

  const road = new THREE.Mesh(new THREE.BoxGeometry(36, 0.06, 4.6), roadMat);
  road.position.set(0, 0.03, 17.15);
  road.receiveShadow = true;
  scene.add(road);

  const dashMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.8 });
  for (let x = -15; x <= 15; x += 4.2) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.07, 0.16), dashMat);
    dash.position.set(x, 0.036, 17.15);
    scene.add(dash);
  }

  const forecourt = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.11, 3.2), marbleMat);
  forecourt.position.set(0, 0.055, 2.3);
  forecourt.receiveShadow = true;
  scene.add(forecourt);

  // School Main Building
  const school = new THREE.Group();
  scene.add(school);

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(19.6, 0.55, 8.6), wingTrimMat);
  plinth.position.set(0, 0.275, -2.5);
  plinth.castShadow = true; plinth.receiveShadow = true;
  school.add(plinth);

  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(18.6, 6.3, 7.2), plasterMat);
  mainBody.position.set(0, 3.7, -2.5);
  mainBody.castShadow = true; mainBody.receiveShadow = true;
  school.add(mainBody);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(19.1, 0.28, 7.6), wingTrimMat);
  belt.position.set(0, 3.62, -2.5);
  belt.castShadow = true; belt.receiveShadow = true;
  school.add(belt);
  const beltGold = new THREE.Mesh(new THREE.BoxGeometry(19.15, 0.1, 7.65), goldMat);
  beltGold.position.set(0, 3.78, -2.5);
  school.add(beltGold);

  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(19.3, 0.52, 7.9), wingTrimMat);
  roofCap.position.set(0, 7.05, -2.5);
  roofCap.castShadow = true; roofCap.receiveShadow = true;
  school.add(roofCap);
  const roofGold = new THREE.Mesh(new THREE.BoxGeometry(19.4, 0.12, 8.0), goldMat);
  roofGold.position.set(0, 7.36, -2.5);
  school.add(roofGold);

  // Central Tower & Pediment
  const tower = new THREE.Mesh(new THREE.BoxGeometry(7.8, 8.6, 7.6), plasterMat);
  tower.position.set(0, 4.85, -2.1);
  tower.castShadow = true; tower.receiveShadow = true;
  school.add(tower);

  const pedShape = new THREE.Shape();
  pedShape.moveTo(-4.45, 0);
  pedShape.lineTo(4.45, 0);
  pedShape.lineTo(0, 2.35);
  pedShape.closePath();
  const pedGeo = new THREE.ExtrudeGeometry(pedShape, { depth: 7.9, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 2 });
  pedGeo.translate(0, 0, -3.95);
  const pediment = new THREE.Mesh(pedGeo, wingTrimMat);
  pediment.position.set(0, 9.1, -2.1);
  pediment.castShadow = true; pediment.receiveShadow = true;
  school.add(pediment);

  const pedLineL = new THREE.Mesh(new THREE.BoxGeometry(5.06, 0.16, 0.2), goldMat);
  pedLineL.position.set(-2.22, 10.32, 1.94);
  pedLineL.rotation.z = Math.atan2(2.35, 4.45);
  school.add(pedLineL);
  const pedLineR = new THREE.Mesh(new THREE.BoxGeometry(5.06, 0.16, 0.2), goldMat);
  pedLineR.position.set(2.22, 10.32, 1.94);
  pedLineR.rotation.z = -Math.atan2(2.35, 4.45);
  school.add(pedLineR);

  const spireBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 0.55, 12), goldMat);
  spireBase.position.set(0, 11.75, -2.1);
  school.add(spireBase);
  const spireBall = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 16), goldMat);
  spireBall.position.set(0, 12.18, -2.1);
  school.add(spireBall);

  // Portico & Steps
  const porticoRoof = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.42, 3.1), wingTrimMat);
  porticoRoof.position.set(0, 3.85, 2.75);
  porticoRoof.castShadow = true; porticoRoof.receiveShadow = true;
  school.add(porticoRoof);
  const porticoTrim = new THREE.Mesh(new THREE.BoxGeometry(7.3, 0.12, 3.2), goldMat);
  porticoTrim.position.set(0, 4.08, 2.75);
  school.add(porticoTrim);

  [-2.85, -1.55, 1.55, 2.85].forEach((px) => {
    const colBase = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.35, 0.62), wingTrimMat);
    colBase.position.set(px, 0.72, 3.7);
    school.add(colBase);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 3.15, 16), marbleMat);
    col.position.set(px, 2.42, 3.7);
    col.castShadow = true; col.receiveShadow = true;
    school.add(col);
  });

  for (let s = 0; s < 3; s++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(5.6 + s * 0.5, 0.18, 0.9 + s * 0.42), marbleMat);
    st.position.set(0, 0.46 - s * 0.17, 1.7 + s * 0.28);
    st.receiveShadow = true;
    school.add(st);
  }

  // Wide Crisp Building Signboard (never clipped!)
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(7.3, 1.42, 0.18), signMat);
  signBoard.position.set(0, 4.92, 1.78);
  school.add(signBoard);

  // Hinged Portico Double Doors
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.85, 2.85, 0.35), wingTrimMat);
  doorFrame.position.set(0, 1.98, 1.62);
  school.add(doorFrame);
  const lobbyGlowMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
  const lobbyBack = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.55), lobbyGlowMat);
  lobbyBack.position.set(0, 1.9, 1.54);
  school.add(lobbyBack);

  const doorPivotL = new THREE.Group();
  doorPivotL.position.set(-1.18, 1.9, 1.7);
  const doorLeafL = new THREE.Mesh(new THREE.BoxGeometry(1.16, 2.52, 0.12), woodMat);
  doorLeafL.position.set(0.58, 0, 0); doorLeafL.castShadow = true;
  doorPivotL.add(doorLeafL);
  school.add(doorPivotL);

  const doorPivotR = new THREE.Group();
  doorPivotR.position.set(1.18, 1.9, 1.7);
  const doorLeafR = new THREE.Mesh(new THREE.BoxGeometry(1.16, 2.52, 0.12), woodMat);
  doorLeafR.position.set(-0.58, 0, 0); doorLeafR.castShadow = true;
  doorPivotR.add(doorLeafR);
  school.add(doorPivotR);

  // Live Working Analog Tower Clock (backlit 6 PM – 6 AM)
  const clockRim = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.08, 0.24, 32), goldMat);
  clockRim.rotation.x = Math.PI / 2;
  clockRim.position.set(0, 7.65, 1.74);
  school.add(clockRim);

  const clockFaceMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.25,
    emissive: new THREE.Color(0xfff4c2),
    emissiveIntensity: 0,
  });
  clockFaceMat.map = makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#fffdf7';
    ctx.beginPath(); ctx.arc(w / 2, h / 2, 124, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#072754'; ctx.lineWidth = 7; ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 - Math.PI / 2;
      ctx.strokeStyle = i % 3 === 0 ? '#b45309' : '#072754';
      ctx.lineWidth = i % 3 === 0 ? 6 : 3;
      ctx.beginPath();
      ctx.moveTo(w / 2 + Math.cos(ang) * 92, h / 2 + Math.sin(ang) * 92);
      ctx.lineTo(w / 2 + Math.cos(ang) * 110, h / 2 + Math.sin(ang) * 110);
      ctx.stroke();
    }
    ctx.fillStyle = '#072754'; ctx.font = 'bold 24px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('12', w / 2, 46); ctx.fillText('6', w / 2, h - 46);
    ctx.fillText('3', w - 46, h / 2); ctx.fillText('9', 46, h / 2);
  });
  clockFaceMat.emissiveMap = clockFaceMat.map;
  const clockDial = new THREE.Mesh(new THREE.CircleGeometry(0.95, 32), clockFaceMat);
  clockDial.position.set(0, 7.65, 1.88);
  school.add(clockDial);

  const hourPivot = new THREE.Group(); hourPivot.position.set(0, 7.65, 1.91); school.add(hourPivot);
  const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.03), darkIronMat);
  hourHand.position.set(0, 0.2, 0); hourPivot.add(hourHand);

  const minPivot = new THREE.Group(); minPivot.position.set(0, 7.65, 1.93); school.add(minPivot);
  const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.68, 0.03), darkIronMat);
  minHand.position.set(0, 0.3, 0); minPivot.add(minHand);

  const secPivot = new THREE.Group(); secPivot.position.set(0, 7.65, 1.95); school.add(secPivot);
  const secHand = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.78, 0.02), new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.3 }));
  secHand.position.set(0, 0.33, 0); secPivot.add(secHand);

  const clockHub = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 12), goldMat);
  clockHub.position.set(0, 7.65, 1.97);
  school.add(clockHub);

  // Classroom Windows (front & back)
  function addWindow(x, y, z, rotY = 0) {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    grp.rotation.y = rotY;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.68, 1.62, 0.14), wingTrimMat);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.36, 0.18), windowGlassMat);
    const mullV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.38, 0.21), wingTrimMat);
    const mullH = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.06, 0.21), wingTrimMat);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.12, 0.28), marbleMat);
    sill.position.y = -0.84;
    grp.add(frame, glass, mullV, mullH, sill);
    school.add(grp);
  }
  [-7.2, -5.0, 5.0, 7.2].forEach((wx) => {
    addWindow(wx, 2.25, 1.12, 0);
    addWindow(wx, 5.35, 1.12, 0);
    addWindow(wx, 2.25, -6.12, Math.PI);
    addWindow(wx, 5.35, -6.12, Math.PI);
  });

  // Compound Brick Wall + Tall Gate Pillars + OVERHEAD SCHOOL NAME ARCH BOARD!
  const wallGeoL = new THREE.BoxGeometry(9.8, 1.45, 0.45);
  const wallL = new THREE.Mesh(wallGeoL, brickMat);
  wallL.position.set(-8.65, 0.72, 11.4); wallL.castShadow = true; wallL.receiveShadow = true; scene.add(wallL);
  const wallR = new THREE.Mesh(wallGeoL, brickMat);
  wallR.position.set(8.65, 0.72, 11.4); wallR.castShadow = true; wallR.receiveShadow = true; scene.add(wallR);
  [-8.65, 8.65].forEach((wx) => {
    const wc = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.16, 0.62), marbleMat);
    wc.position.set(wx, 1.52, 11.4); scene.add(wc);
  });

  // Tall Main Gate Pillars flanking the Overhead School Name Arch
  const nightGlowSprites = [];
  function addGlowSprite(x, y, z, colorHex, scale = 1.6) {
    const mat = new THREE.SpriteMaterial({
      map: glowSpriteTex,
      color: colorHex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.position.set(x, y, z);
    sp.scale.set(scale, scale, 1);
    scene.add(sp);
    nightGlowSprites.push({ sprite: sp, baseScale: scale });
  }

  [-3.75, 3.75].forEach((px) => {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(1.05, 4.45, 1.05), wingTrimMat);
    pil.position.set(px, 2.22, 11.4); pil.castShadow = true; pil.receiveShadow = true; scene.add(pil);
    const pilTrim = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.22, 1.18), goldMat);
    pilTrim.position.set(px, 3.55, 11.4); scene.add(pilTrim);
    const pilCap = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.26, 1.26), goldMat);
    pilCap.position.set(px, 4.55, 11.4); scene.add(pilCap);
    const pilLamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 14), lampGlobeMat);
    pilLamp.position.set(px, 4.92, 11.4); scene.add(pilLamp);
    addGlowSprite(px, 4.92, 11.4, 0xffd166, 2.2);
  });

  // Corner compound wall pillars
  [-13.5, 13.5].forEach((px) => {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.35, 0.85), wingTrimMat);
    pil.position.set(px, 1.18, 11.4); pil.castShadow = true; pil.receiveShadow = true; scene.add(pil);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.2, 1.02), goldMat);
    cap.position.set(px, 2.45, 11.4); scene.add(cap);
    const gl = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 12), lampGlobeMat);
    gl.position.set(px, 2.75, 11.4); scene.add(gl);
    addGlowSprite(px, 2.75, 11.4, 0xffca63, 1.7);
  });

  // Overhead Gate Arch Signboard Beam reading "H.K. HIND PUBLIC SCHOOL"
  const gateBeam = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.26, 0.72), goldMat);
  gateBeam.position.set(0, 3.65, 11.4); gateBeam.castShadow = true; scene.add(gateBeam);
  const gateSignBoard = new THREE.Mesh(new THREE.BoxGeometry(8.2, 1.56, 0.36), gateSignMat);
  gateSignBoard.position.set(0, 4.56, 11.4); gateSignBoard.castShadow = true; scene.add(gateSignBoard);
  const gateTopCap = new THREE.Mesh(new THREE.BoxGeometry(8.7, 0.22, 0.56), goldMat);
  gateTopCap.position.set(0, 5.44, 11.4); scene.add(gateTopCap);

  // Double Hinged Iron Gate Leaves
  function buildGateLeaf(width, isLeft) {
    const pivot = new THREE.Group();
    pivot.position.set(isLeft ? -3.18 : 3.18, 0.16, 11.4);
    const dir = isLeft ? 1 : -1;
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(width, 0.12, 0.1), darkIronMat);
    frameTop.position.set(dir * width / 2, 2.22, 0);
    const frameBot = new THREE.Mesh(new THREE.BoxGeometry(width, 0.12, 0.1), darkIronMat);
    frameBot.position.set(dir * width / 2, 0.14, 0);
    const frameMid = new THREE.Mesh(new THREE.BoxGeometry(width, 0.08, 0.09), goldMat);
    frameMid.position.set(dir * width / 2, 1.18, 0);
    pivot.add(frameTop, frameBot, frameMid);
    for (let i = 0; i <= 7; i++) {
      const bx = dir * (0.1 + i * ((width - 0.2) / 7));
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 2.25, 8), darkIronMat);
      bar.position.set(bx, 1.2, 0); bar.castShadow = true; pivot.add(bar);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 6), goldMat);
      tip.position.set(bx, 2.42, 0); pivot.add(tip);
    }
    scene.add(pivot);
    return pivot;
  }
  const gatePivotL = buildGateLeaf(3.12, true);
  const gatePivotR = buildGateLeaf(3.12, false);

  // Flagpole + Waving Indian Tricolor Flag
  const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 7.6, 12), marbleMat);
  flagPole.position.set(-7.6, 3.8, 6.4); flagPole.castShadow = true; scene.add(flagPole);
  const flagKnob = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), goldMat);
  flagKnob.position.set(-7.6, 7.65, 6.4); scene.add(flagKnob);
  const flagTex = makeCanvasTex(192, 128, (ctx, w, h) => {
    ctx.fillStyle = '#FF9933'; ctx.fillRect(0, 0, w, h / 3);
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, h / 3, w, h / 3);
    ctx.fillStyle = '#138808'; ctx.fillRect(0, (h * 2) / 3, w, h / 3);
    ctx.strokeStyle = '#072754'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(w / 2, h / 2, 14, 0, Math.PI * 2); ctx.stroke();
  });
  const flagGeo = new THREE.PlaneGeometry(2.1, 1.35, 16, 6);
  flagGeo.translate(1.05, 0, 0);
  const flagMesh = new THREE.Mesh(flagGeo, new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.7 }));
  flagMesh.position.set(-7.56, 6.72, 6.4); flagMesh.castShadow = true; scene.add(flagMesh);

  // Multi-Part Trees around campus
  function addTree(x, z, scale = 1) {
    const grp = new THREE.Group();
    grp.position.set(x, 0, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * scale, 0.34 * scale, 2.5 * scale, 10), new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.92 }));
    trunk.position.y = 1.25 * scale; trunk.castShadow = true; trunk.receiveShadow = true; grp.add(trunk);
    const fColors = [0x15803d, 0x16a34a, 0x22c55e];
    [[0, 3.3, 0, 1.55], [-0.85, 2.85, 0.35, 1.05], [0.85, 2.9, -0.3, 1.12], [0, 4.15, -0.2, 0.98]].forEach(([fx, fy, fz, r], idx) => {
      const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(r * scale, 1), new THREE.MeshStandardMaterial({ color: fColors[idx % 3], roughness: 0.85 }));
      leaf.position.set(fx * scale, fy * scale, fz * scale);
      leaf.castShadow = true; leaf.receiveShadow = true; grp.add(leaf);
    });
    scene.add(grp);
  }
  addTree(-11.8, 3.5, 1.02);
  addTree(11.6, 3.8, 1.08);
  addTree(-12.5, -5.5, 1.18);
  addTree(12.2, -5.8, 1.15);

  // Parked Yellow School Bus
  const bus = new THREE.Group();
  bus.position.set(8.6, 0.08, 7.6);
  bus.rotation.y = -Math.PI / 2.2;
  const busBodyMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.32, metalness: 0.2 });
  const busBody = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.75, 1.9), busBodyMat);
  busBody.position.set(0, 1.32, 0); busBody.castShadow = true; busBody.receiveShadow = true; bus.add(busBody);
  const busStripe = new THREE.Mesh(new THREE.BoxGeometry(5.24, 0.24, 1.94), wingTrimMat);
  busStripe.position.set(0, 1.05, 0); bus.add(busStripe);
  const busGlass = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.56, 1.95), windowGlassMat);
  busGlass.position.set(-0.08, 1.66, 0); bus.add(busGlass);
  const busNose = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.05, 1.82), busBodyMat);
  busNose.position.set(2.9, 0.96, 0); busNose.castShadow = true; bus.add(busNose);
  [[-1.65, 0.92], [1.65, 0.92], [-1.65, -0.92], [1.65, -0.92]].forEach(([wx, wz]) => {
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.28, 18), darkIronMat);
    wh.rotation.x = Math.PI / 2; wh.position.set(wx, 0.46, wz); wh.castShadow = true; bus.add(wh);
  });
  const headL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), lampGlobeMat);
  headL.position.set(3.4, 0.85, 0.56); bus.add(headL);
  const headR = headL.clone(); headR.position.z = -0.56; bus.add(headR);
  scene.add(bus);

  // Courtyard Lamp Posts with real glow sprites
  function addLampPost(x, z) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 3.8, 10), darkIronMat);
    pole.position.set(x, 1.9, z); pole.castShadow = true; scene.add(pole);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 14), lampGlobeMat);
    globe.position.set(x, 3.9, z); scene.add(globe);
    addGlowSprite(x, 3.9, z, 0xffd166, 2.5);
  }
  addLampPost(-5.2, 7.6);
  addLampPost(5.2, 7.6);

  // ── Luminous Diwali / Festive Fairy Lights (with real radial Glow Sprites, 6 PM – 6 AM!) ──
  const bulbPositions = [];
  function addFairyCurve(p0, p1, sag, count) {
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      bulbPositions.push([
        THREE.MathUtils.lerp(p0[0], p1[0], t),
        THREE.MathUtils.lerp(p0[1], p1[1], t) - Math.sin(t * Math.PI) * sag,
        THREE.MathUtils.lerp(p0[2], p1[2], t),
      ]);
    }
  }
  addFairyCurve([-9.6, 7.36, 1.48], [-3.8, 7.36, 1.48], 0.52, 14);
  addFairyCurve([3.8, 7.36, 1.48], [9.6, 7.36, 1.48], 0.52, 14);
  addFairyCurve([-4.4, 9.15, 2.02], [0, 11.45, 2.02], 0.06, 11);
  addFairyCurve([0, 11.45, 2.02], [4.4, 9.15, 2.02], 0.06, 11);
  addFairyCurve([-3.55, 4.08, 4.35], [0, 4.08, 4.35], 0.34, 9);
  addFairyCurve([0, 4.08, 4.35], [3.55, 4.08, 4.35], 0.34, 9);
  addFairyCurve([-4.1, 5.44, 11.68], [4.1, 5.44, 11.68], 0.14, 13);
  [-9.1, -6.2, -3.9, 3.9, 6.2, 9.1].forEach((vx) => {
    for (let k = 0; k < 5; k++) bulbPositions.push([vx, 7.0 - k * 1.05, 1.54]);
  });
  addFairyCurve([-13.2, 1.62, 11.68], [-4.2, 1.62, 11.68], 0.24, 14);
  addFairyCurve([4.2, 1.62, 11.68], [13.2, 1.62, 11.68], 0.24, 14);

  const bulbGeo = new THREE.SphereGeometry(0.11, 8, 8);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, bulbPositions.length);
  const dummy = new THREE.Object3D();
  const baseBulbColors = [0xffbe0b, 0xff7b29, 0xfff3a1, 0xfb7185, 0x7dd3fc, 0x4ade80];
  const tmpColor = new THREE.Color();

  bulbPositions.forEach((p, idx) => {
    dummy.position.set(p[0], p[1], p[2]);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    bulbs.setMatrixAt(idx, dummy.matrix);
    tmpColor.setHex(baseBulbColors[idx % baseBulbColors.length]);
    bulbs.setColorAt(idx, tmpColor);
    // Add luminous soft halo sprites on every 2nd bulb so night lights genuinely shine & glow!
    if (idx % 2 === 0) {
      addGlowSprite(p[0], p[1], p[2], baseBulbColors[idx % baseBulbColors.length], 0.92);
    }
  });
  bulbs.instanceMatrix.needsUpdate = true;
  if (bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true;
  bulbs.computeBoundingSphere();
  scene.add(bulbs);

  // ── Articulated 3D School Students: Uniformed BOYS & GIRLS (Morning Arrival & 3 PM Dismissal!) ──
  const studentsGroup = new THREE.Group();
  scene.add(studentsGroup);

  const skinTones = [0xe8b58a, 0xd89f72, 0xf0c29a, 0xc98c5f];
  const bagColors = [0xe11d48, 0x2563eb, 0xf59e0b, 0x059669, 0x7c3aed, 0xec4899];

  function createStudentActor(idx) {
    const g = new THREE.Group();
    const isGirl = idx % 2 === 1;
    const skinMat = new THREE.MeshStandardMaterial({ color: skinTones[idx % skinTones.length], roughness: 0.78, envMapIntensity: 0.15 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72, envMapIntensity: 0.18 });
    const uniformNavy = new THREE.MeshStandardMaterial({ color: 0x0b2550, roughness: 0.82, envMapIntensity: 0.12 });
    const tieRed = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.7 });
    const sockMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.8 });
    const beltMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.55 });
    const buckleMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.3, metalness: 0.7 });
    const ribbonMat = new THREE.MeshStandardMaterial({ color: idx % 4 === 1 ? 0xef4444 : 0xfbbf24, roughness: 0.6 });
    const hairMat = new THREE.MeshStandardMaterial({ color: idx % 3 === 0 ? 0x18181b : 0x271c19, roughness: 0.88, envMapIntensity: 0.1 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });
    const bagMat = new THREE.MeshStandardMaterial({ color: bagColors[idx % bagColors.length], roughness: 0.72, envMapIntensity: 0.15 });

    // Legs (with uniform trousers for boys or skin + white knee socks for girls)
    function makeLeg(sideX) {
      const leg = new THREE.Group();
      leg.position.set(sideX, 0.56, 0);
      if (isGirl) {
        const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.06, 0.24, 10), skinMat);
        calf.position.y = -0.12; calf.castShadow = true; leg.add(calf);
        const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.062, 0.22, 10), sockMat);
        sock.position.y = -0.35; sock.castShadow = true; leg.add(sock);
      } else {
        // Neat navy school trouser/shorts + white socks
        const pant = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.07, 0.28, 10), uniformNavy);
        pant.position.y = -0.14; pant.castShadow = true; leg.add(pant);
        const knee = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.06, 0.11, 10), skinMat);
        knee.position.y = -0.32; knee.castShadow = true; leg.add(knee);
        const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.06, 0.13, 10), sockMat);
        sock.position.y = -0.43; sock.castShadow = true; leg.add(sock);
      }
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 0.25), shoeMat);
      shoe.position.set(0, -0.51, 0.045); shoe.castShadow = true; leg.add(shoe);
      return leg;
    }

    const legL = makeLeg(-0.11);
    const legR = makeLeg(0.11);
    g.add(legL, legR);

    // Lower Uniform: Pleated Navy Skirt for Girls / Navy Shorts for Boys
    if (isGirl) {
      const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.31, 0.36, 14), uniformNavy);
      skirt.position.set(0, 0.56, 0); skirt.castShadow = true; g.add(skirt);
    } else {
      const shorts = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.27), uniformNavy);
      shorts.position.set(0, 0.62, 0); shorts.castShadow = true; g.add(shorts);
    }

    // Belt + Gold Buckle at waist
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.06, 0.28), beltMat);
    belt.position.set(0, 0.72, 0); g.add(belt);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.065, 0.04), buckleMat);
    buckle.position.set(0, 0.72, 0.14); g.add(buckle);

    // Crisp White Collared School Shirt + Navy Trim + Red/Gold Striped Tie + Crest Pocket
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.25), shirtMat);
    torso.position.set(0, 0.97, 0); torso.castShadow = true; g.add(torso);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.07, 12), shirtMat);
    collar.position.set(0, 1.21, 0); g.add(collar);

    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.28, 0.03), tieRed);
    tie.position.set(0, 1.0, 0.135); g.add(tie);
    const tieStripe = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.035, 0.034), buckleMat);
    tieStripe.position.set(0, 0.99, 0.136); g.add(tieStripe);

    const pocketBadge = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.02, 10), uniformNavy);
    pocketBadge.rotation.x = Math.PI / 2;
    pocketBadge.position.set(0.12, 1.04, 0.132); g.add(pocketBadge);

    // School Backpack + Front Straps
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.37, 0.17), bagMat);
    bag.position.set(0, 0.98, -0.19); bag.castShadow = true; g.add(bag);
    const bagPocket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.15, 0.06), uniformNavy);
    bagPocket.position.set(0, 0.89, -0.28); g.add(bagPocket);
    [-0.12, 0.12].forEach((sx) => {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.4, 0.03), bagMat);
      strap.position.set(sx, 0.99, 0.132); g.add(strap);
    });

    // Articulated Arms (white sleeves + hands)
    function makeArm(sideX) {
      const arm = new THREE.Group();
      arm.position.set(sideX, 1.14, 0);
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.06, 0.2, 8), shirtMat);
      sleeve.position.y = -0.1; sleeve.castShadow = true; arm.add(sleeve);
      const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.2, 8), skinMat);
      fore.position.y = -0.28; fore.castShadow = true; arm.add(fore);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), skinMat);
      hand.position.y = -0.39; arm.add(hand);
      return arm;
    }
    const armL = makeArm(-0.27);
    const armR = makeArm(0.27);
    g.add(armL, armR);

    // Head, Face & Gender-Distinct Hairstyles
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 14), skinMat);
    head.position.set(0, 1.42, 0); head.castShadow = true; g.add(head);

    // Little eyes & nose so close-ups in 3D view look lively
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    [-0.072, 0.072].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), eyeMat);
      eye.position.set(ex, 1.44, 0.19); g.add(eye);
    });

    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.218, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
    hairCap.position.set(0, 1.45, -0.015); g.add(hairCap);

    if (isGirl) {
      // Cute double braids / ponytails with colorful school ribbons!
      [-0.21, 0.21].forEach((hx) => {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.022, 8, 12), ribbonMat);
        rib.rotation.y = Math.PI / 2;
        rib.position.set(hx, 1.46, -0.05); g.add(rib);
        const braid = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.04, 0.28, 8), hairMat);
        braid.position.set(hx * 1.12, 1.32, -0.06);
        braid.rotation.z = hx < 0 ? 0.18 : -0.18;
        braid.castShadow = true; g.add(braid);
      });
    } else {
      // Neat boy fringe
      const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, 0.12), hairMat);
      fringe.position.set(0, 1.54, 0.15);
      fringe.rotation.x = 0.25; g.add(fringe);
    }

    const sc = 0.88 + (idx % 4) * 0.065;
    g.scale.setScalar(sc);
    studentsGroup.add(g);

    return {
      group: g, legL, legR, armL, armR,
      progress: (idx / 10),
      speed: 0.038 + (idx % 3) * 0.009,
      side: idx % 2 === 0 ? -1 : 1,
      laneOffset: ((idx % 3) - 1) * 0.62,
      stridePhase: idx * 1.35,
    };
  }

  const studentActors = [];
  for (let i = 0; i < 10; i++) studentActors.push(createStudentActor(i));

  // Waypoint path helper: road edge <-> gate <-> portico doors
  const _pos = new THREE.Vector3();
  const _ahead = new THREE.Vector3();
  function sampleStudentPath(p, side, lane, mode, out) {
    // mode 'in': 0 = far road edge, 0.42 = outside gate, 0.62 = through gate, 1 = inside portico
    const u = mode === 'out' ? (1 - p) : p;
    const roadZ = 16.4 + lane * 0.7;
    const gateZ = 11.4;
    const doorZ = 2.0;
    if (u < 0.44) {
      const k = u / 0.44;
      out.set(THREE.MathUtils.lerp(side * 16.8, side * 1.0 + lane * 0.45, k), 0.06, roadZ);
    } else if (u < 0.60) {
      const k = (u - 0.44) / 0.16;
      out.set(THREE.MathUtils.lerp(side * 1.0 + lane * 0.45, lane * 0.75, k), 0.06, THREE.MathUtils.lerp(roadZ, gateZ, k));
    } else {
      const k = (u - 0.60) / 0.40;
      out.set(THREE.MathUtils.lerp(lane * 0.75, lane * 0.35, k), 0.08, THREE.MathUtils.lerp(gateZ, doorZ, k));
    }
    return out;
  }

  // Lighting Rig
  const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x3b6e35, 0.85);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff4d6, 2.25);
  keyLight.position.set(16, 22, 18);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 70;
  keyLight.shadow.camera.left = -22;
  keyLight.shadow.camera.right = 22;
  keyLight.shadow.camera.top = 20;
  keyLight.shadow.camera.bottom = -20;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.03;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.52);
  rimLight.position.set(-14, 12, -16);
  scene.add(rimLight);

  const nightLights = [
    new THREE.PointLight(0xffbe55, 0, 22, 1.45),
    new THREE.PointLight(0xff9f43, 0, 18, 1.5),
    new THREE.PointLight(0xffd166, 0, 18, 1.5),
    new THREE.PointLight(0xffe082, 0, 18, 1.5),
  ];
  nightLights[0].position.set(0, 6.4, 5.2);
  nightLights[1].position.set(-7.6, 4.4, 4.2);
  nightLights[2].position.set(7.6, 4.4, 4.2);
  nightLights[3].position.set(0, 4.2, 12.6);
  nightLights.forEach((nl) => scene.add(nl));

  let scrollProgress = 0;
  let currentGateOpen = 1;
  window.addEventListener('hk-scroll', (e) => {
    scrollProgress = (e.detail && typeof e.detail.progress === 'number') ? e.detail.progress : 0;
  });

  function resize() {
    const w = Math.max(1, mount.clientWidth);
    const h = Math.max(1, mount.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener('resize', resize);
  resize();

  function parseMin(hhmm, fallback) {
    if (!hhmm) return fallback;
    const p = String(hhmm).split(':').map(Number);
    return (p[0] || 0) * 60 + (p[1] || 0);
  }

  function getEnvState() {
    const now = new Date();
    const hour = now.getHours();
    const curMin = hour * 60 + now.getMinutes();
    const hourDec = hour + now.getMinutes() / 60;
    const isSunday = now.getDay() === 0;
    const isNight = hour >= 18 || hour < 6;
    const isEvening = !isNight && hourDec >= 16.5;

    const settings = window.HK_CURRENT_SETTINGS || {};
    const startMin = parseMin(settings.startTime, 8 * 60);
    const lockMin = parseMin(settings.lock, 15 * 60);

    // Real-time student flow:
    // Morning entry: startTime - 90m to startTime + 35m (e.g. 06:30–08:35 AM)
    // Dismissal exit: lock - 10m to lock + 75m (e.g. 14:50–16:15 PM / 3 PM!)
    let studentMode = 'none';
    if (!isSunday) {
      if (curMin >= startMin - 90 && curMin <= startMin + 35) studentMode = 'in';
      else if (curMin >= lockMin - 10 && curMin <= lockMin + 75) studentMode = 'out';
    }

    const st = (window.HK && window.HK.getClockState) ? window.HK.getClockState(settings) : { status: 'open' };
    const gateTarget = (!isSunday && (st.status === 'open' || st.status === 'half' || studentMode !== 'none')) ? 1 : 0;

    return { now, hourDec, isNight, isEvening, gateTarget, studentMode };
  }

  const flagOrigZ = [];
  const fAttr = flagGeo.attributes.position;
  for (let i = 0; i < fAttr.count; i++) flagOrigZ.push(fAttr.getZ(i));

  let frameId = 0;
  let lastT = performance.now();
  const clock = new THREE.Clock();

  function afterDraw(cb) {
    const gl = renderer.getContext();
    const sync = gl.fenceSync && gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!sync) { frameId = window.setTimeout(cb, 80); return; }
    gl.flush();
    const poll = () => {
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) frameId = window.setTimeout(poll, 6);
      else { gl.deleteSync(sync); frameId = window.setTimeout(cb, 80); }
    };
    frameId = window.setTimeout(poll, 6);
  }

  function tick() {
    const nowMs = performance.now();
    const dt = Math.min(0.05, (nowMs - lastT) / 1000);
    lastT = nowMs;
    const t = clock.getElapsedTime();

    const { now, hourDec, isNight, isEvening, gateTarget, studentMode } = getEnvState();

    // Live Analog Tower Clock
    secPivot.rotation.z = -((now.getSeconds() + now.getMilliseconds() / 1000) / 60) * Math.PI * 2;
    minPivot.rotation.z = -((now.getMinutes() + now.getSeconds() / 60) / 60) * Math.PI * 2;
    hourPivot.rotation.z = -(((now.getHours() % 12) + now.getMinutes() / 60) / 12) * Math.PI * 2;

    // Gate & Portico Doors smooth swing
    currentGateOpen = THREE.MathUtils.damp(currentGateOpen, gateTarget, 3.0, dt);
    gatePivotL.rotation.y = -currentGateOpen * 1.38;
    gatePivotR.rotation.y = currentGateOpen * 1.38;
    doorPivotL.rotation.y = currentGateOpen * 1.25;
    doorPivotR.rotation.y = -currentGateOpen * 1.25;

    // Waving Tricolor Flag
    for (let i = 0; i < fAttr.count; i++) {
      const x = fAttr.getX(i);
      const wave = Math.sin(x * 3.1 - t * 4.2) * (0.04 + x * 0.085) * (0.55 + currentGateOpen * 0.45);
      fAttr.setZ(i, flagOrigZ[i] + wave);
    }
    fAttr.needsUpdate = true;

    // Walking Students Animation (Strictly scheduled by school time!)
    studentsGroup.visible = studentMode !== 'none';
    if (studentMode !== 'none') {
      studentActors.forEach((actor) => {
        actor.progress = (actor.progress + actor.speed * dt) % 1;
        sampleStudentPath(actor.progress, actor.side, actor.laneOffset, studentMode, _pos);
        sampleStudentPath(Math.min(0.999, actor.progress + 0.015), actor.side, actor.laneOffset, studentMode, _ahead);
        actor.group.position.copy(_pos);
        actor.group.lookAt(_ahead.x, actor.group.position.y, _ahead.z);

        const swing = Math.sin(t * 7.2 + actor.stridePhase);
        actor.legL.rotation.x = swing * 0.56;
        actor.legR.rotation.x = -swing * 0.56;
        actor.armL.rotation.x = -swing * 0.45;
        actor.armR.rotation.x = swing * 0.45;
        actor.group.position.y += Math.abs(swing) * 0.055;
      });
    }

    // Time-of-day & Scroll-Shifting Sun/Moon Key Light & Shadows
    const scrollShift = (scrollProgress - 0.15) * 16;
    const dayArc = THREE.MathUtils.clamp((hourDec - 6) / 12, 0.08, 0.92);
    const sunAngle = Math.PI * (1 - dayArc);

    if (isNight) {
      keyLight.color.setHex(0xc7dcff);
      keyLight.intensity = THREE.MathUtils.damp(keyLight.intensity, 0.65, 2.5, dt);
      keyLight.position.set(Math.sin(t * 0.04) * 5 + scrollShift * 0.5, 22, 14);
      hemiLight.color.setHex(0x284b8c);
      hemiLight.groundColor.setHex(0x0b1628);
      hemiLight.intensity = THREE.MathUtils.damp(hemiLight.intensity, 0.42, 2.5, dt);
    } else {
      const sunX = Math.cos(sunAngle) * 24 + scrollShift;
      const sunY = Math.max(10, Math.sin(sunAngle) * 24 + 3);
      keyLight.color.setHex(isEvening ? 0xffcfa0 : 0xfff6e0);
      keyLight.intensity = THREE.MathUtils.damp(keyLight.intensity, isEvening ? 1.85 : 2.35, 2.5, dt);
      keyLight.position.set(sunX, sunY, 18 - scrollProgress * 7);
      hemiLight.color.setHex(isEvening ? 0xffe4c4 : 0xdbeafe);
      hemiLight.groundColor.setHex(0x3f6e38);
      hemiLight.intensity = THREE.MathUtils.damp(hemiLight.intensity, isEvening ? 0.62 : 0.85, 2.5, dt);
    }

    // Luminous Diwali Fairy Lights & Halos (ON 6 PM – 6 AM automatic!)
    bulbs.visible = isNight;
    if (isNight) {
      for (let i = 0; i < bulbPositions.length; i++) {
        const twinkle = 0.72 + 0.28 * Math.sin(t * 4.8 + i * 0.9);
        tmpColor.setHex(baseBulbColors[i % baseBulbColors.length]).multiplyScalar(twinkle * 1.45);
        bulbs.setColorAt(i, tmpColor);
      }
      if (bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true;
    }
    nightGlowSprites.forEach((g, idx) => {
      const tw = isNight ? (0.7 + 0.3 * Math.sin(t * 4.2 + idx * 1.1)) : 0;
      g.sprite.material.opacity = THREE.MathUtils.damp(g.sprite.material.opacity, tw * 0.92, 4, dt);
      const sc = g.baseScale * (isNight ? (0.94 + 0.14 * Math.sin(t * 3.6 + idx)) : 0.6);
      g.sprite.scale.set(sc, sc, 1);
    });

    const glowTarget = isNight ? 1 : 0;
    windowGlassMat.emissiveIntensity = THREE.MathUtils.damp(windowGlassMat.emissiveIntensity, isNight ? 1.35 : 0, 3, dt);
    clockFaceMat.emissiveIntensity = THREE.MathUtils.damp(clockFaceMat.emissiveIntensity, isNight ? 1.0 : 0, 3, dt);
    signMat.emissiveIntensity = THREE.MathUtils.damp(signMat.emissiveIntensity, isNight ? 0.82 : 0.04, 3, dt);
    gateSignMat.emissiveIntensity = THREE.MathUtils.damp(gateSignMat.emissiveIntensity, isNight ? 0.88 : 0.05, 3, dt);
    lampGlobeMat.emissiveIntensity = THREE.MathUtils.damp(lampGlobeMat.emissiveIntensity, isNight ? 2.4 : 0, 3, dt);
    nightLights[0].intensity = THREE.MathUtils.damp(nightLights[0].intensity, glowTarget * 48, 3, dt);
    nightLights[1].intensity = THREE.MathUtils.damp(nightLights[1].intensity, glowTarget * 32, 3, dt);
    nightLights[2].intensity = THREE.MathUtils.damp(nightLights[2].intensity, glowTarget * 32, 3, dt);
    nightLights[3].intensity = THREE.MathUtils.damp(nightLights[3].intensity, glowTarget * 28, 3, dt);

    if (camResetting) {
      camera.position.x = THREE.MathUtils.damp(camera.position.x, DEFAULT_CAM.x, 4.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, DEFAULT_CAM.y, 4.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, DEFAULT_CAM.z, 4.5, dt);
      controls.target.x = THREE.MathUtils.damp(controls.target.x, DEFAULT_TARGET.x, 4.5, dt);
      controls.target.y = THREE.MathUtils.damp(controls.target.y, DEFAULT_TARGET.y, 4.5, dt);
      controls.target.z = THREE.MathUtils.damp(controls.target.z, DEFAULT_TARGET.z, 4.5, dt);
      if (camera.position.distanceTo(DEFAULT_CAM) < 0.08) camResetting = false;
    }

    controls.update();
    renderer.render(scene, camera);

    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);
  }

  tick();

  window.addEventListener('beforeunload', () => {
    cancelAnimationFrame(frameId);
    clearTimeout(frameId);
    window.removeEventListener('resize', resize);
    renderer.dispose();
  });
}
