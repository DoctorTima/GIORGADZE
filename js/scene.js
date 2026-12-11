// BMW G20 studio viewer. Based on the DGC inspection module (scene.js), extended with:
// - drive-out driven by the Blender samples (media/motion-poses.json), wheels roll by distance / 0.3286 m,
// - keyboard control on the canvas (arrows rotate, +/- zoom),
// - an occlusion test so a marker shows only when its part is actually visible from the camera.
import * as T from './vendor/three-runtime.js';

const angles = { hood: -1.05, trunk: 1.05, doorFL: -1.05, doorFR: 1.05, doorRL: -1, doorRR: 1 };
const axisFor = name => name.startsWith('door') ? 'y' : 'x';
const vec = values => new T.Vector3().fromArray(values);
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const ROLL = 0.3286;

function softShadow() {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 128;
  const ctx = tile.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 9, 64, 64, 63);
  g.addColorStop(0, 'rgba(0,0,0,.39)'); g.addColorStop(.55, 'rgba(0,0,0,.19)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  const shadow = new T.Mesh(new T.PlaneGeometry(3.25, 6.3), new T.MeshBasicMaterial({ map: new T.CanvasTexture(tile), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = -.009;
  return shadow;
}

export async function createStudio({ host, source, wide, motion, onParts, onMove, onLoss, onSpin, note }) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.55));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  const studio = new T.Scene();
  const paper = new T.Color('#e5e6e7');
  studio.background = paper;
  const environment = new T.RoomEnvironment(), prefilter = new T.PMREMGenerator(renderer);
  const lightmap = prefilter.fromScene(environment, .045);
  studio.environment = lightmap.texture;
  environment.dispose(); prefilter.dispose();
  const floor = softShadow();
  const carriage = new T.Group();
  studio.add(new T.HemisphereLight(0xffffff, 0x585e67, 1.9), floor, carriage);
  const camera = new T.PerspectiveCamera(37, 1, .035, 70);
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-label', 'BMW в 3D. Поворот пальцем, мышью или стрелками, приближение колесом или клавишами плюс и минус.');
  canvas.setAttribute('role', 'img');
  canvas.tabIndex = 0;
  const controls = new T.OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.enablePan = false;
  controls.minDistance = .34; controls.maxDistance = 14;
  controls.maxPolarAngle = Math.PI * .512; controls.autoRotateSpeed = .83;
  let car;
  try {
    car = (await new T.GLTFLoader().setMeshoptDecoder(T.MeshoptDecoder).loadAsync(source)).scene;
  } catch (error) {
    lightmap.dispose(); controls.dispose(); renderer.dispose(); throw error;
  }
  const hinges = Object.fromEntries(Object.keys(angles).map(k => [k, car.getObjectByName(k)]));
  if (Object.values(hinges).some(x => !x)) throw Error('В модели отсутствует узел открывания.');
  carriage.add(car);
  host.replaceChildren(canvas);
  canvas.addEventListener('webglcontextlost', ev => { ev.preventDefault(); renderer.setAnimationLoop(null); onLoss(); });
  const wheels = ['FL', 'FR', 'RL', 'RR'].map(k => car.getObjectByName('Wheel_' + k)).filter(Boolean);
  const wheelRest = wheels.map(w => w.rotation.x);
  const paint = new Set();
  car.traverse(obj => {
    if (!obj.isMesh) return;
    for (const m of [].concat(obj.material)) {
      m.envMapIntensity = .86;
      if (m.userData?.paintRole === 'body') paint.add(m);
    }
  });
  const targetAngles = Object.fromEntries(Object.keys(angles).map(k => [k, 0]));
  function setParts(names) {
    for (const k of Object.keys(angles)) targetAngles[k] = names.includes(k) ? angles[k] : 0;
    onParts(Object.keys(angles).filter(k => targetAngles[k]));
  }
  let shot = wide, travel = null, pickup = null, slice = [], active = '', last = 0, visible = true, still = 0;
  const intersection = new IntersectionObserver(records => { visible = records[0].isIntersecting; });
  intersection.observe(host.parentElement);
  function fitFov(view, dist) {
    return Math.min(112, Math.max(view.fov, T.MathUtils.radToDeg(2 * Math.atan(view.width / (2 * dist * camera.aspect)))));
  }
  function resize() {
    const { width, height } = host.getBoundingClientRect();
    renderer.setSize(Math.max(1, width), Math.max(1, height), false);
    camera.aspect = Math.max(.01, width / Math.max(1, height));
    if (shot) camera.fov = fitFov(shot, vec(shot.eye).distanceTo(vec(shot.target)));
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize); ro.observe(host); resize();
  function setSpin(value) { controls.autoRotate = value; onSpin(value); }
  function resetDrive() {
    pickup = null; car.position.z = 0; floor.position.z = 0;
    wheels.forEach((w, i) => { w.rotation.x = wheelRest[i]; });
  }
  function view(v, immediate = false) {
    setSpin(false); resetDrive(); controls.enableDamping = false; controls.update();
    controls.enableDamping = !reduced(); shot = v;
    const eye = vec(v.eye), look = vec(v.target), fov = fitFov(v, eye.distanceTo(look));
    setParts(v.open || []);
    if (reduced() || immediate) {
      travel = null; camera.position.copy(eye); controls.target.copy(look); camera.fov = fov;
      camera.updateProjectionMatrix(); controls.update();
    } else {
      travel = { start: performance.now(), fromEye: camera.position.clone(), toEye: eye, fromTarget: controls.target.clone(), toTarget: look, fromFov: camera.fov, toFov: fov };
    }
    still = 0;
  }
  controls.addEventListener('start', () => { travel = null; shot = null; resetDrive(); setSpin(false); });
  controls.addEventListener('change', () => { still = 0; });

  // keyboard: rotate around the target and zoom, without page scroll
  const sph = new T.Spherical();
  canvas.addEventListener('keydown', ev => {
    const keys = { ArrowLeft: [-.16, 0, 1], ArrowRight: [.16, 0, 1], ArrowUp: [0, -.1, 1], ArrowDown: [0, .1, 1], '+': [0, 0, .88], '=': [0, 0, .88], '-': [0, 0, 1.14] };
    const k = keys[ev.key]; if (!k) return;
    ev.preventDefault(); travel = null; shot = null; setSpin(false);
    const off = camera.position.clone().sub(controls.target);
    sph.setFromVector3(off);
    sph.theta += k[0];
    sph.phi = T.MathUtils.clamp(sph.phi + k[1], .2, controls.maxPolarAngle);
    sph.radius = T.MathUtils.clamp(sph.radius * k[2], controls.minDistance, controls.maxDistance);
    camera.position.copy(controls.target).add(off.setFromSpherical(sph));
    controls.update(); still = 0;
  });

  // drive-out: Blender samples (forward metres per frame at 24 fps), else a smooth 2.4 m
  const samples = Array.isArray(motion) && motion.length > 2 ? motion.map(s => s.forwardMeters) : null;
  const driveLength = samples ? samples[samples.length - 1] : 2.4;
  const driveMs = samples ? (samples.length - 1) / 24 * 1000 : 3000;
  function forwardAt(t) {
    if (!samples) { const u = t * t * (3 - 2 * t); return u * driveLength; }
    const f = t * (samples.length - 1), i = Math.min(samples.length - 2, Math.floor(f));
    return T.MathUtils.lerp(samples[i], samples[i + 1], f - i);
  }
  function drive() {
    view(wide, true);
    if (reduced()) return;
    pickup = { start: performance.now() };
    car.position.z = -driveLength; floor.position.z = -driveLength;
  }

  let xrSession = null, hitSource = null, reference = null, placed = false, reticle = null, xrPending = false, placement = null;
  async function enterAR() {
    if (xrSession || xrPending) return;
    xrPending = true; let session;
    try {
      session = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['hit-test'], optionalFeatures: ['local-floor'] });
      xrSession = session;
      const saved = { view: shot, eye: camera.position.clone(), target: controls.target.clone(), fov: camera.fov };
      setSpin(false); resetDrive(); travel = null; controls.enabled = false;
      renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local');
      await renderer.xr.setSession(session);
      reference = renderer.xr.getReferenceSpace();
      hitSource = await session.requestHitTestSource({ space: await session.requestReferenceSpace('viewer') });
      reticle = new T.Mesh(new T.RingGeometry(.13, .16, 36).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xb9e45b, side: T.DoubleSide }));
      reticle.matrixAutoUpdate = false; reticle.visible = false; studio.add(reticle);
      studio.background = null; floor.visible = false; carriage.visible = false; placed = false; placement = null;
      session.addEventListener('select', () => {
        if (!reticle?.visible || !placement) return;
        carriage.position.copy(placement); carriage.visible = true; placed = true; reticle.visible = false;
      });
      session.addEventListener('end', () => {
        hitSource?.cancel(); hitSource = null; xrSession = null; reference = null;
        if (reticle) { studio.remove(reticle); reticle.geometry.dispose(); reticle.material.dispose(); reticle = null; }
        carriage.position.set(0, 0, 0); carriage.visible = true; floor.visible = true; studio.background = paper;
        renderer.xr.enabled = false; controls.enabled = true; camera.position.copy(saved.eye); controls.target.copy(saved.target);
        camera.fov = saved.fov; shot = saved.view; camera.updateProjectionMatrix(); controls.update(); resize();
        note('Вы вернулись из AR. Выбранный пункт сохранён.');
      });
    } catch (error) {
      if (session) await session.end().catch(() => {});
      xrSession = null; renderer.xr.enabled = false; controls.enabled = true; studio.background = paper; floor.visible = true; carriage.visible = true;
      throw error;
    } finally { xrPending = false; }
  }

  // markers: project, face the camera, sit inside the view, and nothing must cover the part
  const projection = new T.Vector3(), ray = new T.Raycaster(), occluded = new Map();
  let lastOcclusion = 0;
  function testOcclusion(now) {
    if (now - lastOcclusion < 450 || still < 6) return;
    lastOcclusion = now;
    for (const p of slice) {
      const world = carriage.localToWorld(vec(p.anchor)); world.z += car.position.z;
      const dir = world.clone().sub(camera.position); const dist = dir.length(); dir.normalize();
      ray.set(camera.position, dir); ray.far = Math.max(0, dist - .09);
      const hit = ray.intersectObject(car, true).find(h => h.object.visible);
      occluded.set(p.id, Boolean(hit));
    }
  }
  function labels() {
    if (!slice.length) return;
    const area = host.getBoundingClientRect(), positions = [];
    const sorted = slice.slice().sort((a, b) => Number(b.id === active) - Number(a.id === active));
    for (const p of sorted) {
      const world = carriage.localToWorld(vec(p.anchor)); world.z += car.position.z;
      const facing = !p.normal || vec(p.normal).dot(camera.position.clone().sub(world).normalize()) > -.06;
      projection.copy(world).project(camera);
      const x = (projection.x * .5 + .5) * area.width, y = (.5 - projection.y * .5) * area.height;
      const onscreen = projection.z > -1 && projection.z < 1 && x >= 14 && y >= 14 && x < area.width - 14 && y < area.height - 14;
      const overlap = positions.some(v => Math.hypot(v[0] - x, v[1] - y) < 38);
      const cover = p.layer === 'engine' ? 'hood' : p.id === 'boot' ? 'trunk' : p.id === 'door' ? 'doorFR' : null;
      const exposed = !cover || Math.abs(hinges[cover].rotation[axisFor(cover)]) > .48;
      const settling = Boolean(travel) || still < 6;
      const show = exposed && facing && onscreen && !overlap && !pickup && !xrSession && !(occluded.get(p.id) && !settling);
      if (show) positions.push([x, y]);
      onMove(p.id, show, x, y);
    }
  }
  view(wide, true);
  renderer.setAnimationLoop((now, frame) => {
    const dt = Math.min(.08, Math.max(0, (now - last) / 1000)); last = now;
    if ((document.hidden || !visible) && !xrSession) return;
    if (xrSession && frame && hitSource && reference && !placed) {
      const pose = frame.getHitTestResults(hitSource)[0]?.getPose(reference);
      if (reticle) { reticle.visible = Boolean(pose); if (pose) { reticle.matrix.fromArray(pose.transform.matrix); placement = new T.Vector3().setFromMatrixPosition(reticle.matrix); } }
    }
    if (travel) {
      const t = Math.min(1, (now - travel.start) / 420), u = t * t * (3 - 2 * t);
      camera.position.lerpVectors(travel.fromEye, travel.toEye, u); controls.target.lerpVectors(travel.fromTarget, travel.toTarget, u);
      camera.fov = T.MathUtils.lerp(travel.fromFov, travel.toFov, u); camera.updateProjectionMatrix(); if (t === 1) { travel = null; still = 0; }
    }
    if (pickup) {
      const t = Math.min(1, (now - pickup.start) / driveMs);
      const pos = forwardAt(t) - driveLength;
      car.position.z = pos; floor.position.z = pos;
      wheels.forEach((w, i) => { w.rotation.x = wheelRest[i] + pos / ROLL; });
      if (t === 1) resetDrive();
    }
    let moving = false;
    for (const k of Object.keys(hinges)) {
      const axis = axisFor(k), cur = hinges[k].rotation[axis];
      const next = T.MathUtils.lerp(cur, targetAngles[k], reduced() ? 1 : 1 - Math.exp(-dt * 12));
      if (Math.abs(next - cur) > 1e-4) moving = true;
      hinges[k].rotation[axis] = next;
    }
    if (!xrSession) controls.update(dt);
    if (moving || controls.autoRotate || pickup) still = 0; else still++;
    renderer.render(studio, camera);
    testOcclusion(now);
    labels();
  });
  return {
    view, drive, enterAR, spin: () => { travel = null; setSpin(!controls.autoRotate); },
    paint: hex => paint.forEach(m => m.color.set(hex)),
    toggle: k => { if (k in angles) { const names = Object.keys(angles).filter(id => targetAngles[id]); setParts(names.includes(k) ? names.filter(id => id !== k) : [...names, k]); still = 0; } },
    setMarkers: (list, id) => { slice = list.filter(p => p.anchor); active = id; occluded.clear(); lastOcclusion = 0; },
    async usdBlob() {
      const { USDZExporter } = await import('./vendor/usdz-exporter.js');
      const copy = car.clone(true); copy.position.z = 0; copy.updateMatrixWorld(true);
      const bytes = await new USDZExporter().parseAsync(copy, { quickLookCompatible: true, maxTextureSize: 1024 });
      return new Blob([bytes], { type: 'model/vnd.usdz+zip' });
    }
  };
}
