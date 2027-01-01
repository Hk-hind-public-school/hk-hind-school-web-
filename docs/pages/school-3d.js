/* Interactive Realistic 3D School Campus — H.K. Hind Public School (Three.js r170 ES Module) */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/environments/RoomEnvironment.js';

const container = document.getElementById('school-3d-canvas');
if (container) {
  initSchool3D(container);
}

function initSchool3D(mount) {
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
    renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: 'high-performance' });
  } catch {
    mount.innerHTML = '<div class="campus-3d-loading">3D preview is unavailable on this browser.</div>';
    return;
  }

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  mount.innerHTML = '';
  mount.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const fog = new THREE.FogExp2(0xdbeafe, 0.0115);
  scene.fog = fog;
  scene.background = new THREE.Color(0xbbe0fc);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(42, Math.max(1, mount.clientWidth) / Math.max(1, mount.clientHeight), 0.2, 160);
  const DEFAULT_CAM = new THREE.Vector3(14, 9.2, 22.5);
  const DEFAULT_TARGET = new THREE.Vector3(0, 2.7, 0);
  camera.position.copy(DEFAULT_CAM);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(DEFAULT_TARGET);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.minDistance = 8.5;
  controls.maxDistance = 38;
  controls.minPolarAngle = 0.22;
  controls.maxPolarAngle = Math.PI / 2 - 0.045;
  controls.update();

  // WebGL context loss safety
  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
  });

  // Procedural Texture Helpers (zero 404 external files)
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

  const grassTex = makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#4f8f45';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 4200; i++) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(134,205,94,0.28)' : i % 2 === 0 ? 'rgba(34,84,34,0.28)' : 'rgba(163,214,114,0.22)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 2, 4 + Math.random() * 4);
    }
  }, 14, 14);

  const pavingTex = makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, w, h);
    const bw = 64, bh = 32;
    for (let r = 0; r < h / bh; r++) {
      for (let c = -1; c < w / bw + 1; c++) {
        const ox = (r % 2) * (bw / 2);
        ctx.fillStyle = ((r + c) % 2 === 0) ? '#d8dee6' : '#cbd4df';
        ctx.fillRect(c * bw + ox + 1.5, r * bh + 1.5, bw - 3, bh - 3);
      }
    }
  }, 6, 8);

  const plasterTex = makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#f8f2e6';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 3000; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(205,190,165,0.22)' : 'rgba(255,255,255,0.3)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 3, 2);
    }
    ctx.fillStyle = 'rgba(7,39,84,0.06)';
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

  const signTex = makeCanvasTex(512, 112, (ctx, w, h) => {
    ctx.fillStyle = '#072754';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 40px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('H.K. HIND PUBLIC SCHOOL', w / 2, h / 2 - 6);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText('LEARN  •  GROW  •  EXCEL', w / 2, h / 2 + 28);
  });

  // Materials
  const grassMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.94, metalness: 0.0 });
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85, metalness: 0.05 });
  const pavingMat = new THREE.MeshStandardMaterial({ map: pavingTex, roughness: 0.42, metalness: 0.1 });
  const plasterMat = new THREE.MeshStandardMaterial({ map: plasterTex, roughness: 0.78, metalness: 0.02 });
  const wingTrimMat = new THREE.MeshStandardMaterial({ color: 0x072754, roughness: 0.48, metalness: 0.18 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.82 });
  const marbleMat = new THREE.MeshPhysicalMaterial({ color: 0xf1f5f9, roughness: 0.2, metalness: 0.05, clearcoat: 0.65, clearcoatRoughness: 0.22 });
  const brickMat = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.86, metalness: 0.02 });
  const darkIronMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.82 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b3f1d, roughness: 0.62, metalness: 0.04 });
  const windowGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x7dd3fc,
    roughness: 0.08,
    metalness: 0.35,
    reflectivity: 0.9,
    clearcoat: 1,
    emissive: new THREE.Color(0xffb84d),
    emissiveIntensity: 0,
  });
  const signMat = new THREE.MeshStandardMaterial({
    map: signTex,
    roughness: 0.35,
    metalness: 0.15,
    emissiveMap: signTex,
    emissive: new THREE.Color(0xfff1c1),
    emissiveIntensity: 0.08,
  });
  const lampGlobeMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    roughness: 0.15,
    emissive: new THREE.Color(0xffcf6e),
    emissiveIntensity: 0,
  });

  // Ground & Outdoor Horizon
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), grassMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const plaza = new THREE.Mesh(new THREE.BoxGeometry(20, 0.08, 12.2), pavingMat);
  plaza.position.set(0, 0.04, 3.6);
  plaza.receiveShadow = true;
  scene.add(plaza);

  const driveway = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.09, 10.6), pavingMat);
  driveway.position.set(0, 0.045, 11.2);
  driveway.receiveShadow = true;
  scene.add(driveway);

  const road = new THREE.Mesh(new THREE.BoxGeometry(60, 0.06, 5.2), roadMat);
  road.position.set(0, 0.03, 18.2);
  road.receiveShadow = true;
  scene.add(road);

  // Subtle dashed road line
  for (let x = -24; x <= 24; x += 4.5) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.07, 0.18), new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.8 }));
    dash.position.set(x, 0.036, 18.2);
    scene.add(dash);
  }

  // Reflective marble forecourt strip (catches sun/moon sheen)
  const forecourt = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.11, 3.2), marbleMat);
  forecourt.position.set(0, 0.055, 2.3);
  forecourt.receiveShadow = true;
  scene.add(forecourt);

  // School Main Building Group
  const school = new THREE.Group();
  scene.add(school);

  // Plinth foundation
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(19.6, 0.55, 8.6), wingTrimMat);
  plinth.position.set(0, 0.275, -2.5);
  plinth.castShadow = true; plinth.receiveShadow = true;
  school.add(plinth);

  // Left & Right 2-Storey Classroom Wings
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(18.6, 6.3, 7.2), plasterMat);
  mainBody.position.set(0, 3.7, -2.5);
  mainBody.castShadow = true; mainBody.receiveShadow = true;
  school.add(mainBody);

  // Central floor belt cornice
  const belt = new THREE.Mesh(new THREE.BoxGeometry(19.1, 0.28, 7.6), wingTrimMat);
  belt.position.set(0, 3.62, -2.5);
  belt.castShadow = true; belt.receiveShadow = true;
  school.add(belt);
  const beltGold = new THREE.Mesh(new THREE.BoxGeometry(19.15, 0.1, 7.65), goldMat);
  beltGold.position.set(0, 3.78, -2.5);
  school.add(beltGold);

  // Roof parapet & gold coping
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(19.3, 0.52, 7.9), wingTrimMat);
  roofCap.position.set(0, 7.05, -2.5);
  roofCap.castShadow = true; roofCap.receiveShadow = true;
  school.add(roofCap);
  const roofGold = new THREE.Mesh(new THREE.BoxGeometry(19.4, 0.12, 8.0), goldMat);
  roofGold.position.set(0, 7.36, -2.5);
  school.add(roofGold);

  // Central Tower & Pediment
  const tower = new THREE.Mesh(new THREE.BoxGeometry(6.8, 8.6, 7.6), plasterMat);
  tower.position.set(0, 4.85, -2.1);
  tower.castShadow = true; tower.receiveShadow = true;
  school.add(tower);

  const pedShape = new THREE.Shape();
  pedShape.moveTo(-4.1, 0);
  pedShape.lineTo(4.1, 0);
  pedShape.lineTo(0, 2.35);
  pedShape.closePath();
  const pedGeo = new THREE.ExtrudeGeometry(pedShape, { depth: 7.9, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 2 });
  pedGeo.translate(0, 0, -3.95);
  const pediment = new THREE.Mesh(pedGeo, wingTrimMat);
  pediment.position.set(0, 9.1, -2.1);
  pediment.castShadow = true; pediment.receiveShadow = true;
  school.add(pediment);

  // Gold pediment trim lines
  const pedLineL = new THREE.Mesh(new THREE.BoxGeometry(4.75, 0.16, 0.2), goldMat);
  pedLineL.position.set(-2.05, 10.32, 1.94);
  pedLineL.rotation.z = Math.atan2(2.35, 4.1);
  school.add(pedLineL);
  const pedLineR = new THREE.Mesh(new THREE.BoxGeometry(4.75, 0.16, 0.2), goldMat);
  pedLineR.position.set(2.05, 10.32, 1.94);
  pedLineR.rotation.z = -Math.atan2(2.35, 4.1);
  school.add(pedLineR);

  // Grand Finial / Spire on top
  const spireBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 0.55, 12), goldMat);
  spireBase.position.set(0, 11.75, -2.1);
  school.add(spireBase);
  const spireBall = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 16), goldMat);
  spireBall.position.set(0, 12.18, -2.1);
  school.add(spireBall);

  // Entrance Portico & Marble Steps
  const porticoRoof = new THREE.Mesh(new THREE.BoxGeometry(7.1, 0.42, 3.1), wingTrimMat);
  porticoRoof.position.set(0, 3.85, 2.75);
  porticoRoof.castShadow = true; porticoRoof.receiveShadow = true;
  school.add(porticoRoof);
  const porticoTrim = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.12, 3.2), goldMat);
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

  // Steps
  for (let s = 0; s < 3; s++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(5.6 + s * 0.5, 0.18, 0.9 + s * 0.42), marbleMat);
    st.position.set(0, 0.46 - s * 0.17, 1.7 + s * 0.28);
    st.receiveShadow = true;
    school.add(st);
  }

  // School Name Signboard (lights softly at night)
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.32, 0.16), signMat);
  signBoard.position.set(0, 4.86, 1.76);
  school.add(signBoard);

  // Portico Double Doors (hinged — swing open during school hours!)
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
  doorLeafL.position.set(0.58, 0, 0);
  doorLeafL.castShadow = true;
  doorPivotL.add(doorLeafL);
  school.add(doorPivotL);

  const doorPivotR = new THREE.Group();
  doorPivotR.position.set(1.18, 1.9, 1.7);
  const doorLeafR = new THREE.Mesh(new THREE.BoxGeometry(1.16, 2.52, 0.12), woodMat);
  doorLeafR.position.set(-0.58, 0, 0);
  doorLeafR.castShadow = true;
  doorPivotR.add(doorLeafR);
  school.add(doorPivotR);

  // ── Working Analog School Clock on Central Tower (Backlit at night!) ──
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

  // Classroom Windows (front & back rows)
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
  [-7.2, -4.9, 4.9, 7.2].forEach((wx) => {
    addWindow(wx, 2.25, 1.12, 0);
    addWindow(wx, 5.35, 1.12, 0);
    addWindow(wx, 2.25, -6.12, Math.PI);
    addWindow(wx, 5.35, -6.12, Math.PI);
  });

  // Compound Wall + Hinged Main Double Iron Gate
  const wallGeoL = new THREE.BoxGeometry(10.5, 1.45, 0.45);
  const wallL = new THREE.Mesh(wallGeoL, brickMat);
  wallL.position.set(-8.8, 0.72, 11.4); wallL.castShadow = true; wallL.receiveShadow = true; scene.add(wallL);
  const wallR = new THREE.Mesh(wallGeoL, brickMat);
  wallR.position.set(8.8, 0.72, 11.4); wallR.castShadow = true; wallR.receiveShadow = true; scene.add(wallR);
  const capMat = marbleMat;
  [-8.8, 8.8].forEach((wx) => {
    const wc = new THREE.Mesh(new THREE.BoxGeometry(10.7, 0.16, 0.62), capMat);
    wc.position.set(wx, 1.52, 11.4); scene.add(wc);
  });

  [-3.55, 3.55, -14.1, 14.1].forEach((px) => {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.55, 0.85), wingTrimMat);
    pil.position.set(px, 1.28, 11.4); pil.castShadow = true; pil.receiveShadow = true; scene.add(pil);
    const pilCap = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.22, 1.06), goldMat);
    pilCap.position.set(px, 2.66, 11.4); scene.add(pilCap);
    const pilLamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 14), lampGlobeMat);
    pilLamp.position.set(px, 2.98, 11.4); scene.add(pilLamp);
  });

  function buildGateLeaf(width, isLeft) {
    const pivot = new THREE.Group();
    pivot.position.set(isLeft ? -3.12 : 3.12, 0.18, 11.4);
    const dir = isLeft ? 1 : -1;
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(width, 0.12, 0.1), darkIronMat);
    frameTop.position.set(dir * width / 2, 2.02, 0);
    const frameBot = new THREE.Mesh(new THREE.BoxGeometry(width, 0.12, 0.1), darkIronMat);
    frameBot.position.set(dir * width / 2, 0.12, 0);
    const frameMid = new THREE.Mesh(new THREE.BoxGeometry(width, 0.08, 0.09), goldMat);
    frameMid.position.set(dir * width / 2, 1.08, 0);
    pivot.add(frameTop, frameBot, frameMid);
    for (let i = 0; i <= 7; i++) {
      const bx = dir * (0.1 + i * ((width - 0.2) / 7));
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 2.05, 8), darkIronMat);
      bar.position.set(bx, 1.1, 0); bar.castShadow = true; pivot.add(bar);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 6), goldMat);
      tip.position.set(bx, 2.22, 0); pivot.add(tip);
    }
    scene.add(pivot);
    return pivot;
  }
  const gatePivotL = buildGateLeaf(3.05, true);
  const gatePivotR = buildGateLeaf(3.05, false);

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
  flagMesh.position.set(-7.56, 6.72, 6.4);
  flagMesh.castShadow = true;
  scene.add(flagMesh);

  // Multi-Part Trees around campus
  function addTree(x, z, scale = 1) {
    const grp = new THREE.Group();
    grp.position.set(x, 0, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * scale, 0.34 * scale, 2.5 * scale, 10), new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.92 }));
    trunk.position.y = 1.25 * scale; trunk.castShadow = true; trunk.receiveShadow = true;
    grp.add(trunk);
    const fColors = [0x15803d, 0x16a34a, 0x22c55e];
    [[0, 3.3, 0, 1.55], [-0.85, 2.85, 0.35, 1.05], [0.85, 2.9, -0.3, 1.12], [0, 4.15, -0.2, 0.98]].forEach(([fx, fy, fz, r], idx) => {
      const leaf = new THREE.Mesh(
        new THREE.DodecahedronGeometry(r * scale, 1),
        new THREE.MeshStandardMaterial({ color: fColors[idx % 3], roughness: 0.85 })
      );
      leaf.position.set(fx * scale, fy * scale, fz * scale);
      leaf.castShadow = true; leaf.receiveShadow = true;
      grp.add(leaf);
    });
    scene.add(grp);
  }
  addTree(-11.8, 3.5, 1.05);
  addTree(11.6, 3.8, 1.12);
  addTree(-12.5, -5.5, 1.2);
  addTree(12.2, -5.8, 1.18);

  // Parked Miniature Yellow School Bus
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

  // Courtyard Street Lamps
  function addLampPost(x, z) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 3.8, 10), darkIronMat);
    pole.position.set(x, 1.9, z); pole.castShadow = true; scene.add(pole);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 14), lampGlobeMat);
    globe.position.set(x, 3.9, z); scene.add(globe);
  }
  addLampPost(-5.2, 7.6);
  addLampPost(5.2, 7.6);

  // ── Diwali / Festive String Fairy Lights (InstancedMesh, turns ON 6 PM – 6 AM!) ──
  const bulbPositions = [];
  function addFairyCurve(p0, p1, sag, count) {
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const x = THREE.MathUtils.lerp(p0[0], p1[0], t);
      const y = THREE.MathUtils.lerp(p0[1], p1[1], t) - Math.sin(t * Math.PI) * sag;
      const z = THREE.MathUtils.lerp(p0[2], p1[2], t);
      bulbPositions.push([x, y, z]);
    }
  }
  // Roofline swags
  addFairyCurve([-9.6, 7.36, 1.48], [-3.4, 7.36, 1.48], 0.52, 16);
  addFairyCurve([3.4, 7.36, 1.48], [9.6, 7.36, 1.48], 0.52, 16);
  // Central pediment outline
  addFairyCurve([-4.1, 9.15, 2.02], [0, 11.45, 2.02], 0.06, 12);
  addFairyCurve([0, 11.45, 2.02], [4.1, 9.15, 2.02], 0.06, 12);
  // Portico awning droop
  addFairyCurve([-3.55, 4.08, 4.35], [0, 4.08, 4.35], 0.34, 10);
  addFairyCurve([0, 4.08, 4.35], [3.55, 4.08, 4.35], 0.34, 10);
  // Vertical wing drapes (authentic Diwali "jhalar" look!)
  [-9.1, -6.2, -3.5, 3.5, 6.2, 9.1].forEach((vx) => {
    for (let k = 0; k < 6; k++) bulbPositions.push([vx, 7.05 - k * 0.92, 1.54]);
  });
  // Compound wall gate swag
  addFairyCurve([-13.8, 1.62, 11.68], [-3.8, 1.62, 11.68], 0.25, 16);
  addFairyCurve([3.8, 1.62, 11.68], [13.8, 1.62, 11.68], 0.25, 16);

  const bulbGeo = new THREE.SphereGeometry(0.115, 8, 8);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, bulbPositions.length);
  const dummy = new THREE.Object3D();
  const baseBulbColors = [0xffbe0b, 0xff6b35, 0xfef08a, 0xf43f5e, 0x38bdf8, 0x4ade80];
  const tmpColor = new THREE.Color();
  bulbPositions.forEach((p, idx) => {
    dummy.position.set(p[0], p[1], p[2]);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    bulbs.setMatrixAt(idx, dummy.matrix);
    tmpColor.setHex(baseBulbColors[idx % baseBulbColors.length]);
    bulbs.setColorAt(idx, tmpColor);
  });
  bulbs.instanceMatrix.needsUpdate = true;
  if (bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true;
  bulbs.computeBoundingSphere();
  scene.add(bulbs);

  // Subtle decorative wire along roof & portico
  const wireMat = new THREE.LineBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.65 });
  function addWire(pts) {
    const geo = new THREE.BufferGeometry().setFromPoints(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    scene.add(new THREE.Line(geo, wireMat));
  }
  addWire(bulbPositions.slice(0, 17));
  addWire(bulbPositions.slice(17, 34));

  // Lighting Rig (Sun/Moon Directional Key + Cool Hemisphere + Night Warm PointLights)
  const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x3b6e35, 0.72);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff4d6, 2.2);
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

  const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.55);
  rimLight.position.set(-14, 12, -16);
  scene.add(rimLight);

  // Night festival warm glow lights (illuminates building facade, portico & gate)
  const nightLights = [
    new THREE.PointLight(0xffb347, 0, 20, 1.5),
    new THREE.PointLight(0xff9f43, 0, 18, 1.5),
    new THREE.PointLight(0xffd166, 0, 16, 1.6),
    new THREE.PointLight(0xffe082, 0, 15, 1.6),
  ];
  nightLights[0].position.set(0, 6.2, 5.2);
  nightLights[1].position.set(-7.5, 4.2, 4.2);
  nightLights[2].position.set(7.5, 4.2, 4.2);
  nightLights[3].position.set(0, 3.8, 12.2);
  nightLights.forEach((nl) => scene.add(nl));

  // Visible Sun & Moon Discs in 3D Sky
  const sunOrb = new THREE.Mesh(
    new THREE.SphereGeometry(1.75, 20, 20),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  scene.add(sunOrb);

  const moonOrb = new THREE.Mesh(
    new THREE.SphereGeometry(1.35, 20, 20),
    new THREE.MeshBasicMaterial({ color: 0xf1f5f9 })
  );
  scene.add(moonOrb);

  // Night Stars (Points)
  const starPos = [];
  for (let i = 0; i < 220; i++) {
    const theta = Math.random() * Math.PI * 2;
    const rad = 45 + Math.random() * 25;
    starPos.push(Math.cos(theta) * rad, 12 + Math.random() * 34, Math.sin(theta) * rad);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.45, transparent: true, opacity: 0 });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // Interactive Mode Overrides
  let modeOverride = 'auto'; // 'auto' | 'day' | 'night'
  let gateOverride = 'auto'; // 'auto' | 'open' | 'closed'
  let scrollProgress = 0;
  let currentGateOpen = 1;
  let camResetting = false;

  window.addEventListener('hk-scroll', (e) => {
    scrollProgress = (e.detail && typeof e.detail.progress === 'number') ? e.detail.progress : 0;
  });

  controls.addEventListener('start', () => { camResetting = false; });

  // Bind HUD Buttons
  const hud = mount.parentElement && mount.parentElement.querySelector('.campus-3d-hud');
  if (hud) {
    hud.querySelectorAll('[data-3d-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        modeOverride = btn.getAttribute('data-3d-mode');
        hud.querySelectorAll('[data-3d-mode]').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });
    const gateBtn = hud.querySelector('[data-3d-gate]');
    if (gateBtn) {
      gateBtn.addEventListener('click', () => {
        gateOverride = gateOverride === 'closed' ? 'open' : gateOverride === 'open' ? 'auto' : 'closed';
        gateBtn.textContent = gateOverride === 'auto' ? 'Gate: Auto' : gateOverride === 'open' ? 'Gate: Open' : 'Gate: Closed';
        gateBtn.classList.toggle('active', gateOverride !== 'auto');
      });
    }
    const rstBtn = hud.querySelector('[data-3d-reset]');
    if (rstBtn) {
      rstBtn.addEventListener('click', () => { camResetting = true; });
    }
  }

  function resize() {
    const w = Math.max(1, mount.clientWidth);
    const h = Math.max(1, mount.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener('resize', resize);
  resize();

  // Helper: read current live clock & open status
  function getEnvState() {
    const now = new Date();
    const hourDec = now.getHours() + now.getMinutes() / 60;
    const isAutoNight = now.getHours() >= 18 || now.getHours() < 6;
    const isNight = modeOverride === 'night' ? true : modeOverride === 'day' ? false : isAutoNight;
    const isEvening = !isNight && (hourDec >= 16.5 && hourDec < 18);

    const st = (window.HK && window.HK.getClockState) ? window.HK.getClockState(window.HK_CURRENT_SETTINGS) : { status: 'open' };
    const gateTarget = gateOverride === 'open' ? 1 : gateOverride === 'closed' ? 0 : (st.status === 'open' || st.status === 'half' ? 1 : 0);

    return { now, hourDec, isNight, isEvening, gateTarget };
  }

  // Flag vertex base copy for wave animation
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

    const { now, hourDec, isNight, isEvening, gateTarget } = getEnvState();

    // Update live 3D Analog School Clock hands
    const sAng = (now.getSeconds() + now.getMilliseconds() / 1000) / 60 * Math.PI * 2;
    const mAng = (now.getMinutes() + now.getSeconds() / 60) / 60 * Math.PI * 2;
    const hAng = ((now.getHours() % 12) + now.getMinutes() / 60) / 12 * Math.PI * 2;
    secPivot.rotation.z = -sAng;
    minPivot.rotation.z = -mAng;
    hourPivot.rotation.z = -hAng;

    // Smoothly swing main gate & portico double doors
    currentGateOpen = THREE.MathUtils.damp(currentGateOpen, gateTarget, 3.2, dt);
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

    // Dynamic Sun/Moon direction based on time + SMOOTH SCROLL SHIFT!
    const scrollShift = (scrollProgress - 0.15) * 18;
    const dayArc = THREE.MathUtils.clamp((hourDec - 6) / 12, 0.08, 0.92);
    const sunAngle = Math.PI * (1 - dayArc);
    const targetSky = isNight ? 0x06142e : isEvening ? 0xf5a26f : 0xa5d8fc;
    const targetFog = isNight ? 0x091a38 : isEvening ? 0xf4b686 : 0xd9eeff;
    scene.background.lerp(tmpColor.setHex(targetSky), dt * 2.5);
    fog.color.lerp(tmpColor.setHex(targetFog), dt * 2.5);

    if (isNight) {
      keyLight.color.setHex(0xc7dcff);
      keyLight.intensity = THREE.MathUtils.damp(keyLight.intensity, 0.72, 2.5, dt);
      keyLight.position.set(Math.sin(t * 0.03) * 6 + scrollShift * 0.6, 22, 14);
      hemiLight.color.setHex(0x1e3a8a);
      hemiLight.groundColor.setHex(0x0b1628);
      hemiLight.intensity = THREE.MathUtils.damp(hemiLight.intensity, 0.36, 2.5, dt);
      sunOrb.visible = false;
      moonOrb.visible = true;
      moonOrb.position.set(14 + scrollShift * 0.35, 19, -24);
      starMat.opacity = THREE.MathUtils.damp(starMat.opacity, 0.92, 2.5, dt);
    } else {
      const sunX = Math.cos(sunAngle) * 26 + scrollShift;
      const sunY = Math.max(9.5, Math.sin(sunAngle) * 25 + 3);
      keyLight.color.setHex(isEvening ? 0xffb36b : 0xfff5d9);
      keyLight.intensity = THREE.MathUtils.damp(keyLight.intensity, isEvening ? 1.85 : 2.35, 2.5, dt);
      keyLight.position.set(sunX, sunY, 16 - scrollProgress * 8);
      hemiLight.color.setHex(isEvening ? 0xfdba74 : 0xdbeafe);
      hemiLight.groundColor.setHex(0x3f6e38);
      hemiLight.intensity = THREE.MathUtils.damp(hemiLight.intensity, isEvening ? 0.56 : 0.78, 2.5, dt);
      sunOrb.visible = true;
      moonOrb.visible = false;
      sunOrb.position.set(sunX * 0.85, Math.max(11, sunY * 0.95), -26);
      starMat.opacity = THREE.MathUtils.damp(starMat.opacity, 0, 2.5, dt);
    }

    // Diwali Fairy Lights, Clock Backlight, Windows & Lamp Posts (ON 6 PM – 6 AM!)
    bulbs.visible = isNight;
    if (isNight) {
      for (let i = 0; i < bulbPositions.length; i++) {
        const twinkle = 0.72 + 0.28 * Math.sin(t * 4.5 + i * 0.9);
        tmpColor.setHex(baseBulbColors[i % baseBulbColors.length]).multiplyScalar(twinkle * 1.35);
        bulbs.setColorAt(i, tmpColor);
      }
      if (bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true;
    }

    const glowTarget = isNight ? 1 : 0;
    windowGlassMat.emissiveIntensity = THREE.MathUtils.damp(windowGlassMat.emissiveIntensity, isNight ? 1.15 : 0, 3, dt);
    clockFaceMat.emissiveIntensity = THREE.MathUtils.damp(clockFaceMat.emissiveIntensity, isNight ? 0.95 : 0, 3, dt);
    signMat.emissiveIntensity = THREE.MathUtils.damp(signMat.emissiveIntensity, isNight ? 0.72 : 0.08, 3, dt);
    lampGlobeMat.emissiveIntensity = THREE.MathUtils.damp(lampGlobeMat.emissiveIntensity, isNight ? 2.1 : 0, 3, dt);
    nightLights[0].intensity = THREE.MathUtils.damp(nightLights[0].intensity, glowTarget * 42, 3, dt);
    nightLights[1].intensity = THREE.MathUtils.damp(nightLights[1].intensity, glowTarget * 26, 3, dt);
    nightLights[2].intensity = THREE.MathUtils.damp(nightLights[2].intensity, glowTarget * 26, 3, dt);
    nightLights[3].intensity = THREE.MathUtils.damp(nightLights[3].intensity, glowTarget * 22, 3, dt);

    // Smooth camera reset
    if (camResetting) {
      camera.position.x = THREE.MathUtils.damp(camera.position.x, DEFAULT_CAM.x, 4, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, DEFAULT_CAM.y, 4, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, DEFAULT_CAM.z, 4, dt);
      controls.target.x = THREE.MathUtils.damp(controls.target.x, DEFAULT_TARGET.x, 4, dt);
      controls.target.y = THREE.MathUtils.damp(controls.target.y, DEFAULT_TARGET.y, 4, dt);
      controls.target.z = THREE.MathUtils.damp(controls.target.z, DEFAULT_TARGET.z, 4, dt);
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
