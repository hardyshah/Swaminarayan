/* Van Vicharan 3D globe for the Vicharan map (vicharan/index.html).
   Draws Nilkanth Varni's forest journey (1792–1799) on a 3D Earth: NASA Blue Marble imagery,
   relief from a height map (exaggerated so the Himalaya read), India per the Survey of India outline,
   the route as raised arcs, a pin per place and the chosen murti walking the route.
   Loaded only when the reader picks "3D globe". The page passes everything in through mount(host, api). */
import * as THREE from '../murti-3d/lib/three.module.min.js';
import {OrbitControls} from '../murti-3d/lib/OrbitControls.js';

const D2R = Math.PI / 180;
const DISP = 0.02;           // relief height for the highest pixel, in Earth radii (about 14 × true height)
const LIFT = 0.0016;         // lines and pins sit this far above the ground

function dirOf(la, lo) {
  const phi = (90 - la) * D2R, th = (lo + 180) * D2R;
  return new THREE.Vector3(-Math.sin(phi) * Math.cos(th), Math.cos(phi), Math.sin(phi) * Math.sin(th));
}
function llOf(v) {
  const n = v.clone().normalize();
  const la = 90 - Math.acos(Math.max(-1, Math.min(1, n.y))) / D2R;
  let lo = Math.atan2(n.z, -n.x) / D2R - 180; if (lo < -180) lo += 360;
  return [la, lo];
}
const ease = k => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = no; i.src = src; });

export async function mount(host, api) {
  const base = new URL('./globe/', import.meta.url).href;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- renderer, scene, camera
  let renderer;
  try { renderer = new THREE.WebGLRenderer({antialias: true, alpha: false, powerPreference: 'high-performance'}); }
  catch (e) { throw new Error('webgl'); }
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const cv = renderer.domElement; cv.className = 'g3-cv'; cv.setAttribute('aria-label', 'Van vicharan on a 3D globe. Drag to turn, scroll or pinch to zoom.'); cv.setAttribute('role', 'img');
  host.appendChild(cv);
  const ov = document.createElement('div'); ov.className = 'g3-ov'; host.appendChild(ov);           // labels
  const tip = document.createElement('div'); tip.className = 'g3-tip'; host.appendChild(tip);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070f);
  const camera = new THREE.PerspectiveCamera(36, 1, 0.005, 100);
  scene.add(camera);
  scene.add(new THREE.AmbientLight(0xffffff, 1.15));
  const sun = new THREE.DirectionalLight(0xfff4e0, 1.9); sun.position.set(-2.5, 2.2, 4); camera.add(sun);

  // ---------- height map (also used to keep lines and pins above the relief)
  const topoImg = await loadImg(base + 'earth-topology.png');
  const tc = document.createElement('canvas'); tc.width = topoImg.width; tc.height = topoImg.height;
  const tx = tc.getContext('2d', {willReadFrequently: true}); tx.drawImage(topoImg, 0, 0);
  const TD = tx.getImageData(0, 0, tc.width, tc.height).data, TW = tc.width, TH = tc.height;
  function hAt(la, lo) {
    const u = ((lo + 180) / 360) * TW - .5, v = ((90 - la) / 180) * TH - .5;
    const x0 = Math.floor(u), y0 = Math.max(0, Math.min(TH - 2, Math.floor(v))), fx = u - x0, fy = Math.max(0, Math.min(1, v - y0));
    const g = (x, y) => TD[((y * TW) + ((x % TW + TW) % TW)) * 4] / 255;
    const a = g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx, b = g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx;
    return (a * (1 - fy) + b * fy) * DISP;
  }
  // the highest relief within a small radius, so a pin or line never sinks into a neighbouring peak
  function hMax(la, lo) { let m = hAt(la, lo); const s = 0.12; for (const [a, b] of [[s, 0], [-s, 0], [0, s], [0, -s]]) m = Math.max(m, hAt(la + a, lo + b)); return m; }
  const onGround = (la, lo, extra = 0) => dirOf(la, lo).multiplyScalar(1 + hMax(la, lo) + LIFT + extra);

  // ---------- earth
  const tl = new THREE.TextureLoader();
  const tex = (f, srgb) => { const t = tl.load(base + f, () => need()); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t; };
  const topoTex = new THREE.Texture(topoImg); topoTex.needsUpdate = true;
  const earthMat = new THREE.MeshPhongMaterial({
    map: tex('earth-blue-marble.jpg', true), bumpMap: topoTex, bumpScale: 6,
    displacementMap: topoTex, displacementScale: DISP,
    specularMap: tex('earth-water.jpg'), specular: new THREE.Color(0x335577), shininess: 22,
  });
  const earth = new THREE.Mesh(new THREE.SphereGeometry(1, 720, 360), earthMat);
  scene.add(earth);
  // a thin glow of atmosphere at the rim
  const atm = new THREE.Mesh(new THREE.SphereGeometry(1.06, 96, 48), new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vN;varying vec3 vP;void main(){vN=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*p;}',
    fragmentShader: 'varying vec3 vN;varying vec3 vP;void main(){float f=pow(clamp(dot(vN,normalize(vP)),0.,1.),2.6);gl_FragColor=vec4(.35,.62,1.,1.)*f*1.3;}',
  }));
  scene.add(atm);
  // stars
  { const n = 2400, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(30 + Math.random() * 20); p.set([v.x, v.y, v.z], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({color: 0xffffff, size: 0.09, sizeAttenuation: true, transparent: true, opacity: .75}))); }

  // ---------- India (Survey of India outline), states and neighbours
  function ringsToLines(rings, color, opacity) {
    const pos = [];
    rings.forEach(r => { for (let i = 0; i + 1 < r.length; i++) {
      const a = r[i], b = r[i + 1]; if (Math.abs(a[0] - b[0]) > 5 || Math.abs(a[1] - b[1]) > 5) continue;
      const pa = onGround(a[1], a[0], .0004), pb = onGround(b[1], b[0], .0004); pos.push(pa.x, pa.y, pa.z, pb.x, pb.y, pb.z); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({color, transparent: true, opacity, depthWrite: false})); scene.add(l); return l;
  }
  const bLines = [];
  if (api.borders) {
    if (api.borders.countries) bLines.push(ringsToLines(api.borders.countries, 0xffffff, .28));
    if (api.borders.states) bLines.push(ringsToLines(api.borders.states, 0xfff1c9, .30));
    if (api.borders.india) bLines.push(ringsToLines(api.borders.india, 0xffcf4a, .95));
  }

  // ---------- route: raised great-circle arcs between stops
  const stops = api.route;                       // [{i, la, lo, ...}]
  const pts = [], stopAt = [];                   // stopAt[k] = index in pts where stop k sits
  let km = 0;
  for (let k = 0; k < stops.length; k++) {
    const s = stops[k];
    if (k === 0) { stopAt.push(0); pts.push(onGround(s.la, s.lo, .002)); continue; }
    const p = stops[k - 1];
    const A = dirOf(p.la, p.lo), B = dirOf(s.la, s.lo);
    const ang = A.angleTo(B); km += ang * 6371;
    const n = Math.max(6, Math.ceil(ang / 0.0035));
    const hA = hMax(p.la, p.lo) + LIFT + .002, hB = hMax(s.la, s.lo) + LIFT + .002;
    for (let j = 1; j <= n; j++) {
      const t = j / n;
      const d = ang < 1e-6 ? B.clone() : A.clone().multiplyScalar(Math.sin((1 - t) * ang) / Math.sin(ang)).add(B.clone().multiplyScalar(Math.sin(t * ang) / Math.sin(ang))).normalize();
      const [la, lo] = llOf(d);
      const h = Math.max(hA * (1 - t) + hB * t, hMax(la, lo) + LIFT + .002) + Math.min(.06, ang * .22) * Math.sin(Math.PI * t);
      pts.push(d.multiplyScalar(1 + h));
    }
    stopAt.push(pts.length - 1);
  }
  const RAD = 6;
  function tubeOf(points, r, mat) {
    const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0);
    const g = new THREE.TubeGeometry(curve, Math.max(2, points.length - 1), r, RAD, false);
    const m = new THREE.Mesh(g, mat); scene.add(m); return m;
  }
  const routeCol = new THREE.Color(api.colors.route || '#2F8F5B');
  const trailCol = new THREE.Color(api.colors.trail || '#E0A800');
  // three thicknesses, so the route stays a fine line when the reader zooms in close
  const ghostMat = new THREE.MeshBasicMaterial({color: routeCol, transparent: true, opacity: .8}), trailMat = new THREE.MeshBasicMaterial({color: trailCol});
  const LODS = pts.length > 1 ? [[2.0, .0011, .0019], [1.4, .00055, .001], [0, .00026, .00048]].map(([d, rg, rt]) => ({d, ghost: tubeOf(pts, rg, ghostMat), trail: tubeOf(pts, rt, trailMat)})) : [];
  function lod(cd) { let hit = false; LODS.forEach(L => { const on = !hit && cd >= L.d; if (on) hit = true; L.ghost.visible = L.trail.visible = on; }); }
  const perSeg = RAD * 6;
  const setTrail = f => LODS.forEach(L => L.trail.geometry.setDrawRange(0, Math.max(0, Math.round(f)) * perSeg));
  setTrail(pts.length);

  // ---------- pins
  const places = api.places;                     // [{i, la, lo, gu, en, days, rank, ms}]
  const pinGrp = new THREE.Group(); scene.add(pinGrp);
  const headGeo = new THREE.SphereGeometry(1, 18, 12), stemGeo = new THREE.CylinderGeometry(.18, .18, 1, 6);
  stemGeo.translate(0, .5, 0);
  const pinCol = new THREE.Color(api.colors.pin || '#2F8F5B'), goldCol = new THREE.Color(api.colors.gold || '#E0A800');
  const heads = [];
  const up = new THREE.Vector3(0, 1, 0);
  places.forEach(p => {
    const g = new THREE.Group();
    const at = onGround(p.la, p.lo, 0); g.position.copy(at);
    g.quaternion.setFromUnitVectors(up, at.clone().normalize());
    const col = p.ms ? goldCol : pinCol;
    const stem = new THREE.Mesh(stemGeo, new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: .85})); stem.scale.set(1, 3.2, 1);
    const head = new THREE.Mesh(headGeo, new THREE.MeshPhongMaterial({color: col, emissive: col, emissiveIntensity: .45, shininess: 60}));
    head.position.y = 3.2; head.userData.p = p;
    const r = p.ms ? 1.5 : 1 + Math.min(.6, Math.log10(1 + p.days) * .35); head.scale.setScalar(r);
    g.add(stem); g.add(head); g.userData.p = p; pinGrp.add(g); heads.push(head); p.g = g; p.head = head;
  });

  // ---------- labels (HTML, placed every frame; bigger places win when labels collide)
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  places.forEach(p => { const d = document.createElement('div'); d.className = 'g3-lb' + (p.ms ? ' ms' : ''); d.innerHTML = `<b lang="gu">${esc(p.gu)}</b><small>${esc(p.en)}</small>`; ov.appendChild(d); p.lb = d; });
  (api.regions || []).forEach(r => { const d = document.createElement('div'); d.className = 'g3-rg'; d.innerHTML = `<span lang="gu">${esc(r.gu)}</span> ${esc(r.en)}`; ov.appendChild(d); r.lb = d; r.v = onGround(r.la, r.lo, .004); });

  // ---------- the traveller (the murti picked on the page)
  const trav = new THREE.Sprite(new THREE.SpriteMaterial({transparent: true, depthTest: false}));
  trav.center.set(.5, 0); trav.renderOrder = 10; trav.visible = false; scene.add(trav);
  let travAspect = 166 / 120;
  async function setTrav(url) {
    if (!url) return;
    try { const img = await loadImg(url); const c = document.createElement('canvas'); const W = 240, H = Math.round(W * (img.naturalHeight || 166) / (img.naturalWidth || 120));
      c.width = W; c.height = H; c.getContext('2d').drawImage(img, 0, 0, W, H); travAspect = H / W;
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; trav.material.map = t; trav.material.needsUpdate = true; need(); } catch (e) { /* the walking dot still shows */ }
  }
  setTrav(api.travImg && api.travImg());
  const dot = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), new THREE.MeshBasicMaterial({color: trailCol})); dot.visible = false; scene.add(dot);

  // ---------- controls and camera
  const controls = new OrbitControls(camera, cv);
  controls.enableDamping = !reduced; controls.dampingFactor = .08; controls.enablePan = false;
  controls.minDistance = 1.07; controls.maxDistance = 6; controls.rotateSpeed = .45; controls.zoomSpeed = .8;
  const HOME = {la: 22.5, lo: 80.5, d: 2.35};
  const camAt = (la, lo, d) => dirOf(la, lo).multiplyScalar(d);
  camera.position.copy(reduced ? camAt(HOME.la, HOME.lo, HOME.d) : camAt(5, -10, 4.6));
  controls.update();
  let userT = 0; controls.addEventListener('start', () => { userT = performance.now(); fly = null; autoRot = false; syncBtns(); });
  controls.addEventListener('change', () => need());

  let fly = null;   // {from, to, d0, d1, t0, ms}
  function flyTo(la, lo, d, ms = 1400) {
    const cur = camera.position.length();
    fly = {from: camera.position.clone().normalize(), to: dirOf(la, lo), d0: cur, d1: d || cur, t0: performance.now(), ms: reduced ? 1 : ms}; need();
  }
  function stepFly(now) {
    if (!fly) return;
    const k = Math.min(1, (now - fly.t0) / fly.ms), e = ease(k);
    const dir = fly.from.clone().lerp(fly.to, e).normalize();
    if (fly.from.dot(fly.to) < -.95) dir.copy(fly.from).applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI * e).normalize();
    const lift = Math.sin(Math.PI * e) * Math.min(1.2, fly.from.angleTo(fly.to) * .9);
    camera.position.copy(dir.multiplyScalar(fly.d0 + (fly.d1 - fly.d0) * e + lift));
    camera.lookAt(0, 0, 0);
    if (k >= 1) fly = null;
  }

  // ---------- play
  let play = null;  // {k, t0, ms, phase}
  let autoRot = false;
  function travAt(v) {
    trav.position.copy(v); trav.visible = !!trav.material.map; dot.position.copy(v); dot.visible = !trav.visible;
  }
  function segMs(k) {
    const sp = api.speed ? api.speed() : 220;
    const a = stops[k - 1], b = stops[k]; const ang = dirOf(a.la, a.lo).angleTo(dirOf(b.la, b.lo));
    return reduced ? 1 : Math.max(sp * 1.6, Math.min(sp * 14, ang * 6371 * sp / 90));
  }
  function startPlay(from = 0) {
    if (stops.length < 2) return;
    fly = null; autoRot = false; play = {k: from, phase: 'stay', t0: performance.now(), ms: 0};
    setTrail(stopAt[from]); travAt(pts[stopAt[from]]); arrive(from); syncBtns(); api.onPlay && api.onPlay(true); need();
  }
  function stopPlay(clear = true) {
    play = null; syncBtns(); api.onPlay && api.onPlay(false);
    if (clear) { setTrail(pts.length); trav.visible = false; dot.visible = false; api.onStop && api.onStop(null); }
    need();
  }
  function arrive(k) {
    const s = stops[k]; const extra = api.onStop ? (api.onStop(s, k) || 0) : 0;
    const sp = api.speed ? api.speed() : 220;
    play.phase = 'stay'; play.t0 = performance.now(); play.ms = reduced ? sp * 3 : sp * 1.4 + Math.min(900, (s.days || 1) * 14) + extra;
    places.forEach(p => p.head.material.emissiveIntensity = p.i === s.i ? 1.2 : .45);
  }
  function stepPlay(now) {
    if (!play) return;
    const dt = now - play.t0;
    if (play.phase === 'stay') {
      if (dt < play.ms) return;
      if (play.k >= stops.length - 1) { stopPlay(false); return; }
      play.phase = 'move'; play.t0 = now; play.ms = segMs(play.k + 1); return;
    }
    const k = Math.min(1, dt / play.ms), e = ease(k);
    const i0 = stopAt[play.k], i1 = stopAt[play.k + 1];
    const f = i0 + (i1 - i0) * e, fi = Math.floor(f), fr = f - fi;
    const v = pts[fi].clone().lerp(pts[Math.min(pts.length - 1, fi + 1)], fr);
    travAt(v); setTrail(f);
    // camera follows unless the reader has just moved it
    if (now - userT > 2500) {
      const want = v.clone().normalize(), len = camera.position.length(), goalLen = Math.min(len, 2.1);
      const nd = camera.position.clone().normalize().lerp(want, reduced ? 1 : .045).normalize();
      camera.position.copy(nd.multiplyScalar(len + (goalLen - len) * .04)); camera.lookAt(0, 0, 0);
    }
    if (k >= 1) { play.k++; arrive(play.k); }
  }

  // ---------- hover and tap
  const ray = new THREE.Raycaster(), mv = new THREE.Vector2();
  let hov = null, downAt = null;
  function pick(ev) {
    const r = cv.getBoundingClientRect(); mv.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(mv, camera);
    const hit = ray.intersectObjects([earth, ...heads], false)[0];
    if (hit && hit.object !== earth) return hit.object.userData.p;
    // a forgiving tap: the nearest pin within 18 px on screen
    let best = null, bd = 18 * 18; const w = r.width, h = r.height;
    places.forEach(p => { if (!p.vis) return; const dx = p.sx - (ev.clientX - r.left), dy = p.sy - (ev.clientY - r.top); const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = p; } void w; void h; });
    return best;
  }
  function showTip(p, ev) {
    if (!p) { tip.classList.remove('on'); cv.style.cursor = ''; hov = null; return; }
    cv.style.cursor = 'pointer';
    if (hov !== p) { tip.innerHTML = api.tipHTML ? api.tipHTML(p) : `<b>${esc(p.gu)}</b> ${esc(p.en)}`; hov = p; }
    const r = host.getBoundingClientRect(); let x = ev.clientX - r.left + 16, y = ev.clientY - r.top + 12;
    x = Math.min(x, r.width - tip.offsetWidth - 8); y = Math.min(y, r.height - tip.offsetHeight - 8); tip.style.transform = `translate(${x}px,${y}px)`; tip.classList.add('on');
  }
  cv.addEventListener('pointermove', ev => { if (ev.pointerType === 'mouse' && !ev.buttons) showTip(pick(ev), ev); });
  cv.addEventListener('pointerleave', () => showTip(null));
  cv.addEventListener('pointerdown', ev => { downAt = [ev.clientX, ev.clientY]; });
  cv.addEventListener('pointerup', ev => {
    if (!downAt || Math.hypot(ev.clientX - downAt[0], ev.clientY - downAt[1]) > 6) return; downAt = null;
    const p = pick(ev); if (p) { showTip(null); api.onPick && api.onPick(p.i); }
  });
  cv.addEventListener('dblclick', ev => {
    const r = cv.getBoundingClientRect(); mv.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(mv, camera);
    const hit = ray.intersectObject(earth, false)[0]; if (!hit) return; const [la, lo] = llOf(hit.point);
    flyTo(la, lo, Math.max(controls.minDistance + .02, 1 + (camera.position.length() - 1) * (ev.shiftKey ? 2 : .45)), 700);
  });

  // ---------- on-globe buttons
  const bar = document.createElement('div'); bar.className = 'g3-bar';
  bar.innerHTML = `<button type="button" class="g3b pri" data-a="play"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg><span>Play van vicharan</span></button>
    <button type="button" class="g3b" data-a="home" title="Show all of the journey">⌂ <span>Whole route</span></button>
    <button type="button" class="g3b" data-a="hima" title="Fly to the Himalaya">⛰ <span>Himalaya</span></button>
    <button type="button" class="g3b" data-a="spin" aria-pressed="false" title="Turn the globe slowly">⟳ <span>Turn</span></button>`;
  host.appendChild(bar);
  const zb = document.createElement('div'); zb.className = 'g3-zoom';
  zb.innerHTML = '<button type="button" data-z="in" aria-label="Zoom in">+</button><button type="button" data-z="out" aria-label="Zoom out">−</button>';
  host.appendChild(zb);
  const info = document.createElement('div'); info.className = 'g3-info';
  info.innerHTML = `<b>${stops.length}</b> stops · about <b>${(Math.round(km / 100) * 100).toLocaleString('en-IN')}</b> km as the crow flies · relief ×14 · <span class="cr">Earth: NASA Blue Marble</span>`;
  host.appendChild(info);
  function syncBtns() {
    const b = bar.querySelector('[data-a="play"]'); b.querySelector('span').textContent = play ? 'Stop' : 'Play van vicharan'; b.classList.toggle('pri', !play);
    b.querySelector('svg').innerHTML = play ? '<rect x="6" y="5" width="4" height="14"/><rect x="14" y="5" width="4" height="14"/>' : '<path d="M7 4l13 8-13 8z"/>';
    bar.querySelector('[data-a="spin"]').setAttribute('aria-pressed', autoRot ? 'true' : 'false');
  }
  function home(ms) { flyTo(HOME.la, HOME.lo, HOME.d, ms); }
  bar.addEventListener('click', e => {
    const a = e.target.closest('button')?.dataset.a; if (!a) return;
    if (a === 'play') play ? stopPlay() : startPlay();
    if (a === 'home') home(1100);
    if (a === 'hima') flyTo(29.6, 81.5, 1.33, 1500);
    if (a === 'spin') { autoRot = !autoRot; syncBtns(); need(); }
  });
  zb.addEventListener('click', e => { const z = e.target.dataset.z; if (!z) return; const d = camera.position.length(); const nd = Math.max(controls.minDistance + .005, Math.min(controls.maxDistance, 1 + (d - 1) * (z === 'in' ? .6 : 1.65))); const [la, lo] = llOf(camera.position); flyTo(la, lo, nd, 450); });
  host.tabIndex = -1;
  host.addEventListener('keydown', e => {
    if (e.key === '+' || e.key === '=') zb.querySelector('[data-z="in"]').click();
    else if (e.key === '-') zb.querySelector('[data-z="out"]').click();
    else if (e.key === ' ' && e.target === host) { e.preventDefault(); play ? stopPlay() : startPlay(); }
  });

  // ---------- frame loop (runs only while something moves)
  let raf = 0, alive = true, shown = true;
  function need() { if (!raf && alive && shown) raf = requestAnimationFrame(frame); }
  const tmp = new THREE.Vector3(), camN = new THREE.Vector3();
  function placeLabels() {
    const w = cv.clientWidth, h = cv.clientHeight, cd = camera.position.length();
    camN.copy(camera.position).normalize();
    const boxes = [];
    const near = cd < 1.5, mid = cd < 2.2;
    const list = places.slice().sort((a, b) => b.rank - a.rank);
    for (const p of list) {
      tmp.copy(p.head.getWorldPosition(new THREE.Vector3()));
      const facing = tmp.clone().normalize().dot(camN) > (1 / cd) + .02;
      tmp.project(camera);
      const x = (tmp.x * .5 + .5) * w, y = (-tmp.y * .5 + .5) * h;
      p.sx = x; p.sy = y; p.vis = facing && x > -20 && x < w + 20 && y > -20 && y < h + 20;
      let show = p.vis && (p.ms || near || (mid ? p.rank > 2 : p.rank > 20));
      if (show) { const bw = p.lb.offsetWidth || 70, bh = p.lb.offsetHeight || 28; const bx = x + 8, by = y - bh / 2;
        if (boxes.some(b => bx < b[2] && bx + bw > b[0] && by < b[3] && by + bh > b[1])) show = false; else boxes.push([bx, by, bx + bw, by + bh]); }
      p.lb.style.transform = `translate(${x + 8}px,${y}px) translateY(-50%)`; p.lb.classList.toggle('on', show);
    }
    (api.regions || []).forEach(r => { tmp.copy(r.v); let f = tmp.clone().normalize().dot(camN) > (1 / cd) + .05 && cd < 3.2; tmp.project(camera);
      const x = (tmp.x * .5 + .5) * w, y = (-tmp.y * .5 + .5) * h, bw = r.lb.offsetWidth || 90, bh = r.lb.offsetHeight || 14, bx = x - bw / 2, by = y - bh / 2;
      if (f && boxes.some(b => bx < b[2] && bx + bw > b[0] && by < b[3] && by + bh > b[1])) f = false; else if (f) boxes.push([bx, by, bx + bw, by + bh]);
      r.lb.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; r.lb.classList.toggle('on', f); });
  }
  function frame(now) {
    raf = 0; if (!alive || !shown) return;
    stepFly(now); stepPlay(now);
    if (autoRot && !play && !fly) { camera.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), .0016); camera.lookAt(0, 0, 0); }
    const cd = camera.position.length();
    controls.rotateSpeed = Math.max(.04, Math.min(.5, (cd - 1) * .35));
    const busy = controls.update() || fly || play || autoRot;
    lod(cd);
    const s = Math.max(.0008, (cd - 1) * .0042);       // pins keep about the same size on screen
    pinGrp.children.forEach(g => g.scale.setScalar(s));
    dot.scale.setScalar(s * 1.6);
    trav.scale.set(.06 * (cd - 1) * 1.1 / travAspect, .06 * (cd - 1) * 1.1, 1);
    renderer.render(scene, camera);
    placeLabels();
    if (busy || controls.enableDamping) { if (busy || now - lastMove < 900) need(); }
  }
  let lastMove = 0; controls.addEventListener('change', () => { lastMove = performance.now(); });
  function resize() {
    const w = host.clientWidth || 1, h = host.clientHeight || 1;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); need();
  }
  const ro = new ResizeObserver(resize); ro.observe(host); resize();
  if (!reduced) home(2600); else need();

  return {
    play: startPlay, stop: stopPlay, playing: () => !!play,
    toggle() { play ? stopPlay() : startPlay(); },
    focus(i, d = 1.45) { const p = places.find(x => x.i === i); if (p) flyTo(p.la, p.lo, Math.min(camera.position.length(), d), 1100); },
    setTrav, home,
    show(on) { shown = on; if (on) { resize(); need(); } else { cancelAnimationFrame(raf); raf = 0; if (play) stopPlay(); } },
    dispose() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); controls.dispose(); renderer.dispose(); host.innerHTML = ''; },
  };
}
