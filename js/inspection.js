// Inspection card for the BMW G20 example. Adapted from the DGC module (inspection/app.js).
import { assets, resolveAssets } from './paths.js';
import { createFlat } from './flat.js';

const q = s => document.querySelector(s);
const qa = s => Array.from(document.querySelectorAll(s));
const paint = { blue: '#194374', white: '#e2e4e6', gray: '#72767b', black: '#1b1e22' };
const colorNames = { blue: 'синий', white: 'белый', gray: 'серый', black: 'чёрный' };
const parts = { hood: 'Капот', trunk: 'Багажник', doorFL: 'Передняя левая дверь', doorFR: 'Передняя правая дверь', doorRL: 'Задняя левая дверь', doorRR: 'Задняя правая дверь' };
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const touchApple = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const appleAR = Boolean(document.createElement('a').relList?.supports?.('ar')) || touchApple;

function el(tag, text, cls) { const v = document.createElement(tag); if (text !== undefined) v.textContent = text; if (cls) v.className = cls; return v; }
function pressed(nodes, fn) { nodes.forEach(b => b.setAttribute('aria-pressed', String(fn(b)))); }

export function initInspection(db, hooks) {
  const stage = q('#stage'), poster = q('#poster'), markerHost = q('#markers');
  const live = text => { q('#stage-status').textContent = text; };
  const markers = new Map();
  let studio = null, pending = null, point = null, shade = 'blue', mode = 'body', arObject = null, busyAR = false, lost = false;
  let carView = 'point', explicit = false, isXR = false, fallbackPart = null, arRevision = 0, motion = null;

  const ready = resolveAssets().catch(() => assets);
  const flat = createFlat({ stage, poster, markers, note: live, mark, selected: () => point });
  flat.setCount(12);
  poster.addEventListener('load', () => { if (!studio) flat.stillPins(); });

  function fallbackPoster() {
    if (!point) return;
    const file = carView === 'cabin' ? 'cabin.webp' : fallbackPart === 'hood' ? 'engine-bay.webp' : fallbackPart === 'trunk' ? 'boot.webp' : fallbackPart?.startsWith('door') ? 'door.webp' : carView === 'wide' ? 'studio-front.webp' : point.poster;
    let path = file;
    if (shade !== 'blue' && ['studio-front.webp', 'door.webp', 'boot.webp'].includes(file)) path = file.replace('.webp', '-' + shade + '.webp');
    poster.src = 'media/' + path;
    poster.alt = carView === 'cabin' ? 'Салон BMW G20: передняя панель и экран iDrive' : 'Рендер BMW G20. ' + (carView === 'wide' ? 'Общий вид' : point.label);
    if (!studio || lost) { poster.hidden = Boolean(flat.active() !== 'still'); flat.stillPins(); } else poster.hidden = true;
  }

  function renderNote() {
    const list = db.points.filter(p => p.layer === mode);
    q('#note-kicker').textContent = db.layers.find(l => l.id === mode).label + ', пункт ' + (list.indexOf(point) + 1) + ' из ' + list.length;
    q('#note-title').textContent = point.title;
    q('#note-body').textContent = point.body;
    const hidden = q('#note-hidden'); hidden.hidden = !point.hidden; hidden.textContent = point.hidden || '';
    const dl = q('#note-dl'); dl.replaceChildren();
    for (const [t, d] of [['Что запросить у продавца', point.request], ['Как читать ответ', point.decision]]) {
      const box = el('div'); box.append(el('dt', t), el('dd', d)); dl.append(box);
    }
    const spec = q('#note-spec'); spec.hidden = !point.spec; spec.textContent = point.spec || '';
    const extra = q('#note-extra'); extra.replaceChildren();
    if (point.id === 'oil') { const b = el('button', 'Показать салон и экран iDrive', 'btn-link'); b.type = 'button'; b.onclick = showCabin; extra.append(b); }
    if (point.sources.length) {
      const d = el('details', undefined, 'srcs'); d.append(el('summary', 'Основание: документы BMW'));
      for (const k of point.sources) { const [name, url] = db.sources[k]; const a = el('a', name); a.href = url; a.target = '_blank'; a.rel = 'noopener'; d.append(a); }
      extra.append(d);
    }
    (q('#lead-context') || {}).textContent = 'В сообщение попадёт пункт «' + point.label + '».';
  }

  function choose(id, moveCamera = true, fromUser = false) {
    point = db.points.find(p => p.id === id) || db.points[0];
    mode = point.layer; carView = 'point'; fallbackPart = null; flat.stop();
    if (fromUser) {
      explicit = true;
      try { history.replaceState(null, '', location.pathname + location.search + '#osmotr-' + point.id); } catch {}
    }
    pressed(qa('[data-layer]'), b => b.dataset.layer === mode);
    const list = db.points.filter(p => p.layer === mode), host = q('#points');
    host.replaceChildren(); markerHost.replaceChildren(); markers.clear();
    for (const [i, p] of list.entries()) {
      const n = String(i + 1).padStart(2, '0');
      const b = el('button'); b.type = 'button'; b.dataset.point = p.id;
      b.append(el('small', n), el('span', p.label), el('em', p.anchor ? '' : 'без метки'));
      b.setAttribute('aria-pressed', String(p.id === point.id));
      b.onclick = () => { choose(p.id, true, true); q('#points [aria-pressed=true]')?.focus({ preventScroll: true }); };
      host.append(b);
      if (!p.anchor) continue;
      const m = el('button'); m.type = 'button'; m.hidden = true; m.tabIndex = -1; m.setAttribute('aria-label', p.label); m.setAttribute('aria-pressed', String(p.id === point.id));
      m.append(el('span', n));
      m.onclick = () => { choose(p.id, true, true); q('#points [aria-pressed=true]')?.focus({ preventScroll: true }); };
      markers.set(p.id, m); markerHost.append(m);
    }
    renderNote();
    hooks.onPoint?.(point);
    if (studio && !lost) { studio.setMarkers(list, point.id); if (moveCamera) studio.view(point.camera); invalidateAR(); }
    fallbackPoster();
    if (fromUser) { hooks.track('inspection_point_open', { point: point.id, layer: mode }); if (!studio || lost) live('Студийный ракурс. Полный текст пункта рядом.'); }
  }
  function syncParts(open) { pressed(qa('[data-part]'), b => open.includes(b.dataset.part)); }
  function mark(id, visible, x, y) {
    const b = markers.get(id); if (!b) return; b.hidden = !visible;
    if (visible) { b.style.left = x + 'px'; b.style.top = y + 'px'; }
  }
  function invalidateAR() {
    arRevision++;
    if (arObject) { URL.revokeObjectURL(arObject); arObject = null; }
    const ql = q('#quicklook'), btn = q('#ar');
    ql.hidden = true; btn.hidden = true;
    if (appleAR && assets.arBase) {
      ql.href = assets.arBase + 'BMW_G20_AR' + (shade === 'blue' ? '' : '_' + shade) + '.usdz'; ql.hidden = false;
    } else if (appleAR || isXR || (assets.androidSceneUrl && /Android/i.test(navigator.userAgent))) btn.hidden = false;
    (q('#ar-note') || {}).hidden = !(ql.hidden && btn.hidden);
  }
  function failure() {
    lost = true; studio = null; pending = null; qa('#markers button').forEach(b => { b.hidden = true; });
    q('#canvas-host').replaceChildren(); const l = q('#load'); l.hidden = false; l.disabled = false; l.lastChild.textContent = 'Попробовать 3D ещё раз'; l.classList.add('retry');
    fallbackPoster(); syncParts([]); live('3D не загрузилось. Показаны студийные рендеры, все пункты и форма работают.');
  }
  async function loadStudio() {
    if (studio && !lost) return studio; if (pending) return pending;
    const l = q('#load'); l.lastChild.textContent = 'Загружаем 3D…'; l.disabled = true;
    pending = (async () => {
      try {
        const [{ createStudio }] = await Promise.all([import('./scene.js'), ready, motion ? null : fetch(assets.motion).then(r => r.ok ? r.json() : null).then(j => { motion = j?.motionSamples || null; }).catch(() => {})]);
        flat.stop();
        const result = await createStudio({ host: q('#canvas-host'), source: assets.model, wide: db.wide, motion, onParts: syncParts, onMove: mark, onLoss: failure, onSpin: on => q('#spin').setAttribute('aria-pressed', String(on)), note: live });
        studio = result; lost = false; l.classList.remove('retry'); result.paint(paint[shade]); l.hidden = true; poster.hidden = true;
        result.setMarkers(db.points.filter(p => p.layer === mode), point.id);
        if (!explicit && mode === 'body' && !reduce.matches && !navigator.connection?.saveData) result.drive();
        else result.view(carView === 'wide' ? db.wide : carView === 'cabin' ? db.cabin : point.camera, true);
        live('Поворачивайте машину мышью, пальцем или стрелками. Приближение колесом, щипком или клавишами плюс и минус.');
        hooks.track('model_ready'); invalidateAR(); return result;
      } catch (err) { console.warn('BMW viewer', err?.message); failure(); return null; }
      finally { pending = null; }
    })();
    return pending;
  }
  async function openAR() {
    if (busyAR) return;
    if (!appleAR && !isXR && assets.androidSceneUrl && /Android/i.test(navigator.userAgent)) {
      location.href = 'intent://arvr.google.com/scene-viewer/1.0?file=' + encodeURIComponent(assets.androidSceneUrl) + '&mode=ar_preferred#Intent;scheme=https;package=com.google.android.googlequicksearchbox;end;'; return;
    }
    const v = await loadStudio(); if (!v) return;
    if (!appleAR && isXR) { try { await v.enterAR(); hooks.track('ar_open'); } catch { live('AR в этом режиме недоступен. Осмотр в 3D продолжается.'); } return; }
    if (!appleAR) return;
    busyAR = true; q('#ar').disabled = true; live('Готовим файл для AR…');
    try {
      const revision = arRevision, blob = await v.usdBlob();
      if (revision !== arRevision) { live('Выбор изменился. Нажмите «Посмотреть в AR» ещё раз.'); return; }
      arObject = URL.createObjectURL(blob); const a = q('#quicklook'); a.href = arObject; a.hidden = false; q('#ar').hidden = true; live('Файл готов. Нажмите «Открыть в AR».');
    } catch { live('AR подготовить не удалось. 3D-осмотр доступен.'); }
    finally { busyAR = false; q('#ar').disabled = false; }
  }
  async function showCabin() {
    explicit = true; carView = 'cabin'; fallbackPart = null; flat.stop(); fallbackPoster();
    const v = lost ? null : await loadStudio();
    if (v) { v.setMarkers([], null); v.view(db.cabin); }
    live('Салон BMW G20: панель приборов и экран iDrive.'); invalidateAR();
  }

  for (const b of qa('[data-layer]')) b.onclick = () => { const first = db.points.find(p => p.layer === b.dataset.layer); choose(first.id, true, true); };
  for (const b of qa('[data-shade]')) b.onclick = async () => {
    shade = b.dataset.shade; pressed(qa('[data-shade]'), x => x === b); fallbackPoster(); invalidateAR();
    if (studio) studio.paint(paint[shade]); else if (lost) await flat.recolor(shade); else await loadStudio();
    if (!studio && flat.active() === 'still' && poster.src.includes('engine-bay.webp')) live('Моторный отсек показан на синей студийной модели.');
    else live('Цвет кузова: ' + colorNames[shade] + '. Окрашены и проёмы, и внутренняя сторона капота.');
    hooks.track('paint_change', { color: shade });
  };
  for (const [key, label] of Object.entries(parts)) {
    const b = el('button', label); b.type = 'button'; b.dataset.part = key; b.setAttribute('aria-pressed', 'false'); q('#part-list').append(b);
    b.onclick = async () => {
      explicit = true; if (carView === 'cabin') carView = 'point';
      const s = lost ? null : await loadStudio();
      if (s) { s.toggle(key); invalidateAR(); }
      else { flat.stop(); fallbackPart = fallbackPart === key ? null : key; fallbackPoster(); syncParts(fallbackPart ? [key] : []); live(fallbackPart === 'hood' ? 'Открытый моторный отсек, студийный ракурс.' : fallbackPart ? 'На этом ракурсе показаны открытые панели.' : 'Возврат к выбранной точке.'); }
    };
  }
  q('#cabin').onclick = showCabin;
  q('#overview').onclick = async () => { carView = 'wide'; fallbackPart = null; explicit = true; flat.stop(); fallbackPoster(); const s = lost ? null : await loadStudio(); if (s) { s.setMarkers(db.points.filter(p => p.layer === mode), point.id); s.view(db.wide); } else await flat.orbit(shade); invalidateAR(); };
  q('#spin').onclick = async () => { explicit = true; const s = lost ? null : await loadStudio(); if (s) s.spin(); else await flat.spin(shade); };
  q('#drive').onclick = async () => { explicit = true; carView = 'wide'; const s = lost ? null : await loadStudio(); if (s) s.drive(); else await flat.drive(); };
  q('#load').onclick = loadStudio;
  q('#ar').onclick = openAR;
  q('#quicklook').onclick = () => hooks.track('ar_open');
  q('#lead').onclick = () => hooks.onLead(point);

  choose('front', false); invalidateAR(); ready.then(invalidateAR);
  if (navigator.xr?.isSessionSupported) navigator.xr.isSessionSupported('immersive-ar').then(ok => { isXR = ok; invalidateAR(); }).catch(() => {});
  const autoload = matchMedia('(min-width: 701px)').matches && !navigator.connection?.saveData && !reduce.matches;
  if (autoload) {
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); setTimeout(loadStudio, 250); } }, { rootMargin: '200px' });
    io.observe(stage);
  }
  return {
    select(id) { explicit = true; choose(id, true, false); hooks.track('inspection_point_open', { point: id, layer: mode, via: 'link' }); },
    current: () => point,
    shade: () => shade
  };
}
