import { initInspection } from './inspection.js';

const q = (s, r = document) => r.querySelector(s);
const qa = (s, r = document) => Array.from(r.querySelectorAll(s));
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const portraitMQ = matchMedia('(max-width: 699px), (max-width: 899px) and (orientation: portrait)');
const TG = 'giorgadze_k';
const VIEWS = ['chto-nashli', 'pochemu-otkazalis', 'doplata', 'kampaniya'];
const ANCHORS = ['osmotr', 'proverka', 'podbor', 'razbory', 'otchet'];

/* ---------------- state: one viewer, one tab ---------------- */
const KEY = 'giorgadze-demo-v1';
let state = {};
try { state = JSON.parse(sessionStorage.getItem(KEY) || '{}') || {}; } catch { state = {}; }
const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch {} };
state.log ||= [];

/* ---------------- events (no personal data, no message text) ---------------- */
let inspection = null;
function track(event, extra = {}) {
  const p = inspection?.current();
  const record = { event, vehicle: 'bmw-g20-2019', point: p?.id, layer: p?.layer, color: inspection?.shade(), utm_content: state.utm?.utm_content, ...extra };
  window.dispatchEvent(new CustomEvent('dgc:inspection', { detail: record }));
  if (window.parent !== window) { try { window.parent.postMessage({ type: 'dgc:inspection', payload: record }, location.origin); } catch {} }
  const t = new Date();
  state.log.unshift({ t: t.toTimeString().slice(0, 8), e: event, p: record.point || '', f: extra.form || '' });
  state.log = state.log.slice(0, 40); save(); renderLog();
}

/* ---------------- views & routing ---------------- */
function showView(name) {
  for (const v of qa('main [data-view]')) v.hidden = v.dataset.view !== name;
  document.body.dataset.page = name;
  if (name !== 'home') for (const a of qa('#nav a')) a.removeAttribute('aria-current');
}
function scrollToId(id) {
  const el = document.getElementById(id); if (!el) return;
  requestAnimationFrame(() => el.scrollIntoView({ block: 'start', behavior: 'auto' }));
}
function route(initial = false) {
  const h = decodeURIComponent(location.hash.slice(1));
  let view = 'home', target = null, point = null, open = null;
  if (VIEWS.includes(h)) view = h;
  else if (h.startsWith('osmotr-')) { point = h.slice(7); target = 'osmotr'; }
  else if (h === 'podbor-forma') { target = 'podbor'; open = 'pick'; }
  else if (ANCHORS.includes(h)) target = h;
  const changed = document.body.dataset.page !== view;
  showView(view);
  if (point && inspection) inspection.select(point);
  if (view !== 'home') {
    window.scrollTo(0, 0);
    q('[data-view="' + view + '"] h1')?.focus({ preventScroll: true });
    if (view === 'kampaniya') { renderLog(); renderMock(); }
  } else if (target) scrollToId(target);
  else if (changed && !initial) window.scrollTo(0, 0);
  if (open === 'pick') openPick();
  closeMenu();
}
window.addEventListener('hashchange', () => route());
q('[data-home]').addEventListener('click', ev => { if (!location.hash) { ev.preventDefault(); window.scrollTo(0, 0); } });

/* ---------------- menu: opens from the lens in the header ---------------- */
const menuBtn = q('#menu-btn'), menu = q('#menu'), menuPic = q('.menu-pic img'), menuCap = q('.menu-cap');
for (const t of qa('.mi-t', menu)) {
  const label = t.textContent; t.setAttribute('aria-hidden', 'true');
  t.innerHTML = [...label].map((c, i) => '<span class="ch" style="--i:' + i + '">' + (c === ' ' ? ' ' : c.replace(/[&<>]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[m])) + '</span>').join('');
  t.insertAdjacentHTML('afterend', '<span class="vh">' + label.replace(/[&<>]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[m]) + '</span>');
}
let menuTimer = 0;
function openMenu() {
  clearTimeout(menuTimer);
  const r = menuBtn.getBoundingClientRect(), head = q('.mast').getBoundingClientRect().bottom;
  menu.style.setProperty('--mx', (r.left + r.width - 22) + 'px'); menu.style.setProperty('--my', (r.top + r.height / 2 - head) + 'px');
  menu.hidden = false; document.documentElement.classList.add('menu-open');
  requestAnimationFrame(() => requestAnimationFrame(() => menu.classList.add('open')));
  menuBtn.setAttribute('aria-expanded', 'true'); q('.menu-l', menuBtn).textContent = 'Закрыть';
  setTimeout(() => q('.menu-nav a', menu).focus({ preventScroll: true }), reduce.matches ? 0 : 280);
}
function closeMenu(focusBtn) {
  if (!menu || menu.hidden) return;
  menu.classList.remove('open'); document.documentElement.classList.remove('menu-open');
  menuBtn.setAttribute('aria-expanded', 'false'); q('.menu-l', menuBtn).textContent = 'Меню';
  menuTimer = setTimeout(() => { menu.hidden = true; }, reduce.matches ? 0 : 520);
  if (focusBtn) menuBtn.focus();
}
menuBtn.addEventListener('click', () => (menuBtn.getAttribute('aria-expanded') === 'true' ? closeMenu(true) : openMenu()));
menu.addEventListener('click', ev => { if (ev.target.closest('a,[data-open]')) closeMenu(false); });
const preview = a => { if (!a || !menuPic) return; if (!menuPic.src.endsWith(a.dataset.pic)) { menuPic.style.opacity = '0'; setTimeout(() => { menuPic.src = a.dataset.pic; menuPic.style.opacity = '1'; }, 140); } menuCap.textContent = q('.vh', a).textContent; };
for (const a of qa('.menu-nav a', menu)) { a.addEventListener('mouseenter', () => preview(a)); a.addEventListener('focus', () => preview(a)); }
document.addEventListener('keydown', ev => {
  if (menu.hidden) return;
  if (ev.key === 'Escape') { ev.preventDefault(); closeMenu(true); return; }
  if (ev.key !== 'Tab') return;
  const items = [menuBtn, ...qa('a[href],button', menu)].filter(e => e.offsetParent !== null);
  const i = items.indexOf(document.activeElement);
  if (ev.shiftKey && (i <= 0)) { ev.preventDefault(); items[items.length - 1].focus(); }
  else if (!ev.shiftKey && (i === items.length - 1 || i === -1)) { ev.preventDefault(); items[0].focus(); }
});
const NAV_OF = { osmotr: 'osmotr', proverka: 'proverka', sistemy: 'proverka', podbor: 'podbor', mashiny: 'mashiny', razbory: 'razbory' };
const navObserver = new IntersectionObserver(entries => {
  for (const e of entries) if (e.isIntersecting) for (const a of qa('#nav a, .menu-nav a')) a.toggleAttribute('aria-current', a.getAttribute('href') === '#' + (NAV_OF[e.target.id] || '-'));
}, { rootMargin: '-45% 0px -50% 0px' });
['osmotr', 'proverka', 'sistemy', 'podbor', 'mashiny', 'razbory', 'otchet'].forEach(id => navObserver.observe(document.getElementById(id)));
navObserver.observe(q('.hero'));

/* ---------------- hero: montage by systems, then the lens on the final frame ---------------- */
(function hero() {
  const cyc = q('#cyc'), frame = q('#frame'), video = q('#hero-video'), pp = q('#playpause'), to3d = q('#to3d');
  const chapters = qa('.chapters-row button');
  /* scanner zones on the wide final frame, in % of the frame: x0, y0, x1, y1 */
  const ZONES = [
    { r: [64, 60, 76, 92], t: 'Колесо и подвеска', i: ['Дата выпуска шин и одинаковая резина на оси', 'Посторонние звуки подвески на тест-драйве', 'Диски и тормоза'], p: null },
    { r: [38, 56, 47, 74], t: 'Колесо и подвеска', i: ['Дата выпуска шин и одинаковая резина на оси', 'Посторонние звуки подвески на тест-драйве', 'Диски и тормоза'], p: null },
    { r: [49, 18, 75, 29], t: 'Крыша и стёкла', i: ['Маркировка стёкол: родные или заменены', 'Люк и уплотнители', 'Следы ремонта на стойках'], p: null },
    { r: [68, 39, 97, 59], t: 'Моторный отсек', i: ['Следы охлаждающей жидкости у бачка', 'Свежий замер масла', 'Версия двигателя по VIN'], p: 'cooling' },
    { r: [74, 58, 99, 86], t: 'Передняя часть', i: ['Зазоры капота и крыльев с двух сторон', 'Родные фары и оптика', 'Следы окраса на кромках'], p: 'front' },
    { r: [52, 29, 80, 43], t: 'Салон и приборы', i: ['Пробег на приборах и по истории', 'Электронный замер масла в iDrive', 'Ошибки на панели'], p: 'oil' },
    { r: [44, 41, 66, 75], t: 'Двери и проёмы', i: ['Границы окраски в проёмах', 'Болты петель без следов снятия', 'Уплотнители и герметик'], p: 'door' },
    { r: [35, 27, 46, 60], t: 'Багажник и задняя часть', i: ['Ниша запасного колеса без следов ремонта', 'Зазоры крышки и задние фонари'], p: 'boot' }
  ];
  const KEY = [3, 4, 0, 6, 5, 2, 7];
  const scan = q('#scan'), scanSt = q('.scan-st', scan), scanPct = q('.scan-pct', scan), scanZone = q('.scan-z', scan), scanList = q('.scan-list', scan), scanGo = q('.scan-go');
  const tall = () => portraitMQ.matches && frame.dataset.tall;
  const toWide = (x, y) => tall() ? [36.5 + (x - 23) * 59.5 / 67, 22 + (y - 33) * 68 / 42] : [x, y];
  const toFrame = (x, y) => tall() ? [23 + (x - 36.5) * 67 / 59.5, 33 + (y - 22) * 42 / 68] : [x, y];
  const zoneAt = (x, y) => { const [u, v] = toWide(x, y); return ZONES.find(z => u >= z.r[0] && u <= z.r[2] && v >= z.r[1] && v <= z.r[3]) || null; };
  const centre = z => toFrame((z.r[0] + z.r[2]) / 2, (z.r[1] + z.r[3]) / 2);
  let zone = undefined, scanRaf = 0, keyIdx = 0;
  function showZone(z) {
    if (z === zone) return; zone = z;
    cancelAnimationFrame(scanRaf); cyc.classList.remove('scanning', 'scanned'); cyc.style.setProperty('--sp', 0);
    scanList.innerHTML = ''; scanGo.hidden = true;
    if (!z) { scanSt.textContent = 'Сканер'; scanPct.textContent = '00'; scanZone.textContent = portraitMQ.matches ? 'Коснитесь машины, чтобы проверить зону' : 'Наведите линзу на машину'; return; }
    scanZone.textContent = z.t; scanSt.textContent = 'Сканирование';
    const done = () => {
      cyc.classList.remove('scanning'); cyc.classList.add('scanned'); cyc.style.setProperty('--sp', 1);
      scanSt.textContent = 'Что проверим в этой зоне'; scanPct.textContent = '100';
      scanList.innerHTML = z.i.map(t => '<li>' + t + '</li>').join('');
      scanGo.hidden = false;
      if (z.p) { scanGo.href = '#osmotr-' + z.p; scanGo.textContent = 'Открыть в 3D-осмотре'; } else { scanGo.href = '#proverka'; scanGo.textContent = 'Как проходит проверка'; }
    };
    if (reduce.matches) return done();
    cyc.classList.add('scanning');
    const t0 = performance.now(), D = 900;
    const step = now => { const k = Math.min(1, (now - t0) / D); cyc.style.setProperty('--sp', k.toFixed(3)); scanPct.textContent = String(Math.round(k * 99)).padStart(2, '0'); if (k < 1) scanRaf = requestAnimationFrame(step); else done(); };
    scanRaf = requestAnimationFrame(step);
  }
  function aim(x, y) { setLens(x, y); showZone(zoneAt(x, y)); }
  const CH = [[0, 'Кузов', 'front'], [3.6, 'Под капотом: охлаждение', 'cooling'], [7.2, 'Двигатель и масло', 'oil'], [9.8, 'Дверной проём', 'door'], [13, 'Салон и iDrive', 'oil'], [16, 'Багажник', 'boot'], [18.8, 'Видеть больше', 'motor']];
  /* on phones the readout under the film narrates each chapter, then turns into the scanner: same strip, same height */
  const CHI = [
    ['Зазоры капота и крыльев с двух сторон', 'Родные фары и оптика', 'Следы окраса на кромках'],
    ['Следы охлаждающей жидкости у бачка', 'История доливов', 'Фото участка с датой'],
    ['Свежий электронный замер масла', 'Версия двигателя по VIN', 'Звук на холостом ходу'],
    ['Границы окраски в проёмах', 'Болты петель без следов снятия', 'Уплотнители и герметик'],
    ['Пробег на приборах и по истории', 'Электронный замер масла в iDrive', 'Ошибки на панели'],
    ['Ниша запасного колеса без следов ремонта', 'Зазоры крышки и задние фонари'],
    ['Версия двигателя по VIN', 'VIN на кузове и в документах', 'Заказ-наряды и пробег по датам']
  ];
  function narrate(i) {
    if (!portraitMQ.matches) return;
    scan.setAttribute('aria-live', 'off');
    scanSt.textContent = 'Что смотрим в этой главе'; scanPct.textContent = String(i + 1).padStart(2, '0');
    scanZone.textContent = CH[i][1];
    scanList.innerHTML = CHI[i].map(t => '<li>' + t + '</li>').join('');
    scanGo.hidden = false; scanGo.href = '#osmotr-' + CH[i][2]; scanGo.textContent = 'Открыть в 3D-осмотре';
  }
  const saveData = Boolean(navigator.connection?.saveData) || /(^|-)2g$/.test(navigator.connection?.effectiveType || '');
  let home = null, current = -1;
  function sizes() {
    home = centre(ZONES[3]); if (cyc.classList.contains('lens-on') && !cyc.classList.contains('dragging')) aim(home[0], home[1]);
    const r = frame.getBoundingClientRect();
    cyc.style.setProperty('--lr', Math.round(Math.max(52, Math.min(130, r.width * (portraitMQ.matches ? .15 : .085)))) + 'px');
  }
  function setLens(x, y) { cyc.style.setProperty('--lx', x + '%'); cyc.style.setProperty('--ly', y + '%'); }
  const fills = chapters.map(b => b.querySelector('.fill'));
  function progress(t) {
    const dur = video.duration || 23.2;
    CH.forEach(([a], k) => {
      const b = k + 1 < CH.length ? CH[k + 1][0] : dur;
      const p = t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a);
      if (fills[k]) fills[k].style.setProperty('--p', p.toFixed(3));
    });
  }
  let raf = 0;
  function tick() { progress(video.currentTime); chapter(video.currentTime); if (portraitMQ.matches) cyc.style.setProperty('--sp', Math.min(1, video.currentTime / (video.duration || 23.2)).toFixed(3)); if (!video.paused && !video.ended) raf = requestAnimationFrame(tick); }
  video.addEventListener('play', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); });
  function chapter(t) {
    let i = 0; for (let k = 0; k < CH.length; k++) if (t >= CH[k][0] - .05) i = k;
    if (i === current) return; current = i;
    q('#ch-num').textContent = String(i + 1).padStart(2, '0') + ' / 07'; q('#ch-name').textContent = CH[i][1];
    chapters.forEach((b, k) => b.setAttribute('aria-current', String(k === i)));
    to3d.href = '#osmotr-' + CH[i][2];
    narrate(i);
  }
  function finish() {
    cyc.classList.remove('is-playing', 'is-paused'); cyc.classList.add('is-end'); scan.setAttribute('aria-live', 'polite');
    setTimeout(() => { cyc.classList.add('lens-on'); zone = undefined; aim(home[0], home[1]); }, reduce.matches ? 0 : 200);
    pp.textContent = 'Смотреть ролик'; pp.setAttribute('aria-pressed', 'false');
    chapters.forEach(b => b.setAttribute('aria-current', 'false')); current = -1; to3d.href = '#osmotr';
    cancelAnimationFrame(raf); progress(0);
  }
  function load() {
    const src = portraitMQ.matches && frame.dataset.tall ? 'media/reel-tall.mp4' : 'media/reel-wide.mp4';
    if (!video.src.endsWith(src)) { video.preload = 'auto'; video.src = src; video.load(); }
  }
  function play(at = 0, auto = false) {
    load();
    cyc.classList.remove('lens-on', 'is-end', 'scanning', 'scanned'); cancelAnimationFrame(scanRaf); zone = undefined; scanGo.hidden = true;
    current = -1; chapter(at); cyc.style.setProperty('--sp', 0);
    let started = false;
    const go = () => {
      if (started) return; started = true; clearTimeout(giveUp);
      try { video.currentTime = at; } catch {}
      video.play().then(() => { cyc.classList.add('is-playing'); cyc.classList.remove('is-paused'); pp.textContent = 'Пауза'; pp.setAttribute('aria-pressed', 'false'); }).catch(finish);
    };
    const giveUp = setTimeout(() => { if (!started && auto) { started = true; video.removeAttribute('src'); video.load(); finish(); } }, 6000);
    if (video.readyState >= (auto ? 4 : 2)) go(); else video.addEventListener(auto ? 'canplaythrough' : 'canplay', go, { once: true });
  }
  video.addEventListener('timeupdate', () => chapter(video.currentTime));
  video.addEventListener('ended', finish);
  pp.addEventListener('click', () => {
    if (cyc.classList.contains('is-playing')) { video.pause(); cyc.classList.remove('is-playing'); cyc.classList.add('is-paused'); pp.textContent = 'Продолжить'; pp.setAttribute('aria-pressed', 'true'); }
    else if (cyc.classList.contains('is-paused')) { video.play(); cyc.classList.add('is-playing'); cyc.classList.remove('is-paused'); pp.textContent = 'Пауза'; pp.setAttribute('aria-pressed', 'false'); }
    else play(0);
  });
  chapters.forEach((b, k) => b.addEventListener('keydown', ev => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(ev.key)) return;
    ev.preventDefault();
    const n = ev.key === 'Home' ? 0 : ev.key === 'End' ? chapters.length - 1 : (k + (ev.key === 'ArrowRight' ? 1 : -1) + chapters.length) % chapters.length;
    chapters[n].focus();
  }));
  chapters.forEach((b, k) => b.addEventListener('click', () => { if (cyc.classList.contains('is-playing') || cyc.classList.contains('is-paused')) { video.currentTime = CH[k][0]; if (video.paused) pp.click(); } else play(CH[k][0]); }));
  sizes(); new ResizeObserver(sizes).observe(cyc);
  portraitMQ.addEventListener('change', () => { if (!cyc.classList.contains('is-playing')) { video.removeAttribute('src'); video.load(); } sizes(); });
  if (reduce.matches || saveData) finish(); else play(0, true);
  const pct = ev => { const r = frame.getBoundingClientRect(); return [Math.max(0, Math.min(100, (ev.clientX - r.left) / r.width * 100)), Math.max(0, Math.min(100, (ev.clientY - r.top) / r.height * 100))]; };
  frame.addEventListener('pointermove', ev => { if (ev.pointerType !== 'mouse' || !cyc.classList.contains('lens-on') || ev.target.closest('.scan')) return; cyc.classList.add('dragging'); const [x, y] = pct(ev); aim(x, y); });
  frame.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse') cyc.classList.remove('dragging'); });
  frame.addEventListener('pointerdown', ev => { if (ev.pointerType === 'mouse' || ev.target.closest('.scan') || !cyc.classList.contains('lens-on')) return; const [x, y] = pct(ev); aim(x, y); });
  frame.addEventListener('keydown', ev => {
    if (!cyc.classList.contains('lens-on')) return;
    if (ev.key === 'Enter' && zone) { ev.preventDefault(); scanGo.click(); return; }
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(ev.key)) return;
    ev.preventDefault(); keyIdx = (keyIdx + (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp' ? -1 : 1) + KEY.length) % KEY.length;
    const [x, y] = centre(ZONES[KEY[keyIdx]]); cyc.classList.remove('dragging'); aim(x, y);
  });
})();

/* ---------------- cars chosen for clients: a native scroller on narrow screens ---------------- */
(function cars() {
  const list = q('#cars'); if (!list) return;
  const step = dir => { const card = q('.car', list); const w = card ? card.getBoundingClientRect().width + 14 : 300; list.scrollBy({ left: dir * w, behavior: reduce.matches ? 'auto' : 'smooth' }); };
  for (const b of qa('[data-cars]')) b.addEventListener('click', () => step(Number(b.dataset.cars)));
  list.addEventListener('keydown', ev => { if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') { ev.preventDefault(); step(ev.key === 'ArrowRight' ? 1 : -1); } });
  const count = q('#car-count b'), cards = qa('.car', list), prev = q('[data-cars="-1"]'), next = q('[data-cars="1"]');
  let ticking = false;
  const where = () => {
    ticking = false;
    const w = cards[0].getBoundingClientRect().width + 14, max = list.scrollWidth - list.clientWidth;
    const i = list.scrollLeft >= max - 4 ? cards.length - 1 : Math.round(list.scrollLeft / w);
    count.textContent = String(i + 1);
    prev.disabled = list.scrollLeft <= 4; next.disabled = list.scrollLeft >= max - 4;
  };
  list.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(where); } }, { passive: true });
  new ResizeObserver(where).observe(list);
})();

/* ---------------- phones: the main action stays one thumb away while no other is on screen ---------------- */
(function dock() {
  const dock = q('#dock'); if (!dock) return;
  const seen = new Set();
  const watch = qa('main .btn-primary, #pick-form, #kontakt, .hero');
  const update = () => {
    const on = portraitMQ.matches && document.body.dataset.page === 'home' && seen.size === 0 && !document.documentElement.classList.contains('menu-open');
    if (on === !dock.hidden) return;
    if (on) { dock.hidden = false; requestAnimationFrame(() => dock.classList.add('on')); }
    else { dock.classList.remove('on'); dock.hidden = true; }
  };
  const io = new IntersectionObserver(es => { for (const e of es) e.isIntersecting ? seen.add(e.target) : seen.delete(e.target); update(); });
  watch.forEach(el => io.observe(el));
  portraitMQ.addEventListener('change', update);
  new MutationObserver(update).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(update).observe(document.body, { attributes: true, attributeFilter: ['data-page'] });
})();

/* ---------------- drafts ---------------- */
function mountDraft(host, text, form) {
  if (!host.firstChild) host.append(q('#draft-tpl').content.cloneNode(true));
  host.hidden = false;
  const ta = q('[data-draft-text]', host), tg = q('[data-tg]', host), copy = q('[data-copy]', host), st = q('[data-copy-state]', host);
  const id = host.closest('form').id + '-draft'; ta.id = id; q('[data-for-draft]', host).htmlFor = id;
  ta.value = text; st.textContent = '';
  const sync = () => { tg.href = 'https://t.me/' + TG + '?text=' + encodeURIComponent(ta.value.trim()); state.lastDraft = ta.value; save(); };
  sync(); ta.oninput = sync;
  tg.target = '_blank'; tg.rel = 'noopener';
  tg.onclick = () => track('messenger_open', { form });
  copy.onclick = async () => {
    try { await navigator.clipboard.writeText(ta.value); st.textContent = 'Скопировано'; }
    catch { ta.focus(); ta.select(); st.textContent = 'Текст выделен, скопируйте его вручную'; }
  };
  track('request_draft_ready', { form });
  ta.focus({ preventScroll: true });
  ta.scrollIntoView({ block: 'nearest' });
}
const fmtMoney = v => { const d = v.replace(/[\s ]/g, ''); return /^\d+$/.test(d) ? d.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') : v.trim(); };

/* ---------------- check dialog ---------------- */
const dlgCheck = q('#dlg-check'), checkForm = q('#check-form');
let checkFrom = null;
const TOPICS = {
  cn: { cooling: 'Доливки антифриза и следы охлаждающей жидкости', oil: 'Свежий замер масла в iDrive', motor: 'Версия двигателя по VIN' },
  po: 'Документы об обслуживании и сверка VIN до аванса'
};
function buildTopics(db) {
  const sel = q('#ck-topic'); sel.replaceChildren();
  const add = (v, t) => { const o = document.createElement('option'); o.value = v; o.textContent = t; sel.append(o); };
  add('general', 'Общий осмотр перед покупкой');
  for (const p of db.points) add('point:' + p.id, p.label);
}
function setTopic(value, label) {
  const sel = q('#ck-topic');
  if (!qa('option', sel).some(o => o.value === value)) { const o = document.createElement('option'); o.value = value; o.textContent = label; sel.insertBefore(o, sel.children[1] || null); }
  sel.value = value;
}
function openCheck(opts = {}) {
  checkFrom = opts.from || null;
  const ctx = q('#check-ctx'); ctx.textContent = '';
  const s = state.check || {};
  q('#ck-link').value = s.listing || ''; q('#ck-note').value = s.note || '';
  q('[data-draft]', checkForm).hidden = true; q('#ck-err').hidden = true;
  if (opts.point) { setTopic('point:' + opts.point.id, opts.point.label); ctx.textContent = 'Пункт осмотра «' + opts.point.label + '» попадёт в сообщение вместе со ссылкой.'; }
  else if (opts.topic) { setTopic('topic:' + opts.topic, opts.topic); ctx.textContent = opts.ask ? 'Вопрос «' + opts.topic + '» уже в сообщении. Добавьте ссылку на объявление.' : 'Тема из разбора: ' + opts.topic.toLowerCase() + '.'; }
  else q('#ck-topic').value = s.topic && qa('option', q('#ck-topic')).some(o => o.value === s.topic) ? s.topic : 'general';
  dlgCheck.showModal();
  track('request_start', { form: 'check' });
}
checkForm.addEventListener('input', () => { state.check = { listing: q('#ck-link').value, topic: q('#ck-topic').value, note: q('#ck-note').value }; save(); });
checkForm.addEventListener('submit', ev => {
  ev.preventDefault();
  const link = q('#ck-link').value.trim(), note = q('#ck-note').value.trim(), sel = q('#ck-topic');
  if (!link && !note) { q('#ck-err').hidden = false; q('#ck-link').focus(); return; }
  q('#ck-err').hidden = true;
  const topic = sel.options[sel.selectedIndex].textContent;
  const lines = ['Константин, здравствуйте. Хочу проверить автомобиль перед покупкой.'];
  if (link) lines.push('Объявление: ' + link);
  lines.push('Главный вопрос: ' + topic + (/[?.!]$/.test(topic) ? '' : '.'));
  if (sel.value.startsWith('point:')) lines.push('Смотрел этот пункт в примере осмотра BMW G20 на вашем сайте.');
  if (checkFrom === 'cn') lines.push('Вопрос появился после разбора «Что нашли?».');
  if (checkFrom === 'po') lines.push('Вопрос появился после разбора «Почему отказались?».');
  if (note) lines.push('Ещё важно: ' + note);
  state.check = { listing: link, topic: sel.value, note }; save();
  mountDraft(q('[data-draft]', checkForm), lines.join('\n'), 'check');
});

/* ---------------- pick: a request configurator on the BMW example (used market: no prices, no factory options) ---------------- */
const pickForm = q('#pick-form');
const CFG = {
  ver: {
    '330i': { vol: '2,0 л', hp: '255', hpl: 'мощность, hp', t: { rwd: '5,6 с', awd: '5,3 с' }, from: 2019 },
    'M340i': { vol: '3,0 л', hp: '382', hpl: 'мощность, hp', t: { rwd: '4,4 с', awd: '4,1 с' }, from: 2020 },
    '330e': { vol: '2,0 л', hp: '288', hpl: 'hp, с электромотором', t: { rwd: '5,6 с', awd: '5,7 с' }, from: 2021 }
  },
  color: { blue: 'синий', white: 'белый', gray: 'серый', black: 'чёрный', any: 'любой' },
  drive: { rwd: 'задний', awd: 'полный xDrive' },
  view: { side: 'вид сбоку', front: 'вид спереди', rear: 'вид сзади' },
  from: { usa: 'в США под заказ', ge: 'в Грузии', any: 'где угодно' }
};
const radio = name => (q(`input[name=${name}]:checked`, pickForm) || {}).value;
const yearsText = (ys, from) => {
  if (!ys.length) return from > 2019 ? 'любые с ' + from : 'любые';
  const n = ys.map(Number).sort((a, b) => a - b);
  return n.length === 1 ? String(n[0]) : n.every((y, i) => !i || y === n[i - 1] + 1) ? n[0] + '–' + n[n.length - 1] : n.join(', ');
};
const kmText = v => v === 'any' ? 'не важен' : 'до ' + fmtMoney(v) + ' км';
const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
function readPick() {
  return {
    ver: radio('ver'), drive: radio('drive'), color: radio('color'), view: radio('view'), km: radio('km'), from: radio('from'),
    years: qa('input[name=year]:checked', pickForm).map(i => i.value),
    budget: q('#pk-budget').value, currency: q('#pk-cur').value, country: q('#pk-country').value, note: q('#pk-note').value
  };
}
(function restorePick() {
  const s = state.pick || {};
  const set = (name, v) => { const i = v && q(`input[name=${name}][value="${v}"]`, pickForm); if (i) i.checked = true; };
  ['ver', 'drive', 'color', 'view', 'km', 'from'].forEach(n => set(n, s[n]));
  if (Array.isArray(s.years)) qa('input[name=year]', pickForm).forEach(i => { i.checked = s.years.includes(i.value); });
  q('#pk-budget').value = s.budget || ''; q('#pk-cur').value = s.currency || 'USD'; q('#pk-country').value = s.country || ''; q('#pk-note').value = s.note || '';
})();
const cfgCar = q('.cfg-car', pickForm), cfgImg = q('#cfg-img'), cfgNext = q('#cfg-next');
let shownSrc = cfgImg.getAttribute('src'), wipeT = 0;
function showCar(src, alt) {
  cfgImg.alt = alt;
  if (src === shownSrc) return; shownSrc = src;
  clearTimeout(wipeT); cfgCar.classList.remove('wiping');
  if (reduce.matches || !cfgImg.complete || !cfgImg.naturalWidth) { cfgImg.src = src; cfgNext.hidden = true; return; }
  cfgNext.src = src;
  const go = () => {
    if (shownSrc !== src) return;
    cfgNext.hidden = false; void cfgCar.offsetWidth; cfgCar.classList.add('wiping');
    wipeT = setTimeout(() => { cfgImg.src = src; cfgNext.hidden = true; cfgCar.classList.remove('wiping'); }, 720);
  };
  (cfgNext.decode ? cfgNext.decode() : Promise.resolve()).then(go, go);
}
function tick(el, text) { if (el.textContent === text) return; el.textContent = text; el.classList.remove('tick'); void el.offsetWidth; el.classList.add('tick'); }
function renderPick() {
  const p = readPick(), v = CFG.ver[p.ver] || CFG.ver['330i'];
  // model years that this version had in the US before the facelift
  let changed = false;
  qa('input[name=year]', pickForm).forEach(i => { const off = Number(i.value) < v.from; if (off && i.checked) { i.checked = false; changed = true; } i.disabled = off; i.closest('label').classList.toggle('off', off); });
  if (changed) p.years = qa('input[name=year]:checked', pickForm).map(i => i.value);
  q('#year-hint').textContent = v.from > 2019 ? p.ver + ' этого поколения продавали в США с ' + v.from + ' модельного года.' : '';
  const years = yearsText(p.years, v.from), color = CFG.color[p.color] || 'синий', drive = CFG.drive[p.drive] || 'задний';
  q('#ov-color').textContent = cap(color);
  q('#ov-ver').textContent = p.ver + ', ' + (p.drive === 'awd' ? 'xDrive' : 'задний');
  q('#ov-year').textContent = cap(years) + ', ' + (p.km === 'any' ? 'пробег не важен' : kmText(p.km));
  q('#sum-car').textContent = 'BMW ' + p.ver + (p.drive === 'awd' ? ' xDrive' : '');
  q('#sum-color').textContent = color; q('#sum-drive').textContent = drive; q('#sum-years').textContent = years; q('#sum-km').textContent = kmText(p.km);
  tick(q('#sp-vol'), v.vol); tick(q('#sp-hp'), v.hp); q('#sp-hp-l').textContent = v.hpl; tick(q('#sp-t'), v.t[p.drive] || v.t.rwd);
  cfgCar.dataset.any = p.color === 'any' ? '1' : '0';
  const shade = p.color === 'any' ? 'white' : p.color;
  showCar('media/cfg/' + p.view + '-' + shade + '.webp', 'BMW 3 серии G20, ' + (p.color === 'any' ? 'цвет не важен' : color) + ', ' + (CFG.view[p.view] || ''));
  return p;
}
renderPick();
let pickStarted = false, warmed = false;
function startPick() { if (pickStarted) return; pickStarted = true; track('request_start', { form: 'pick' }); }
function warm() { if (warmed) return; warmed = true; for (const v of ['side', 'front', 'rear']) for (const c of ['blue', 'white', 'gray', 'black']) { const i = new Image(); i.src = 'media/cfg/' + v + '-' + c + '.webp'; } }
function openPick() {
  if (document.body.dataset.page !== 'home') { location.hash = 'podbor-forma'; return; }
  q('#podbor').scrollIntoView({ block: 'start', behavior: reduce.matches ? 'auto' : 'smooth' });
  if (innerWidth > 980) setTimeout(() => q('#pk-budget').focus({ preventScroll: true }), reduce.matches ? 0 : 450);
  startPick();
}
pickForm.addEventListener('focusin', startPick, { once: true });
pickForm.addEventListener('pointerenter', warm, { once: true });
pickForm.addEventListener('focusin', warm, { once: true });
new IntersectionObserver((es, io) => { if (es.some(e => e.isIntersecting)) { warm(); io.disconnect(); } }, { rootMargin: '400px 0px' }).observe(pickForm);
const pickDraft = q('[data-draft]', pickForm);
function pickEdited(ev) {
  if (ev.target.closest('[data-draft]')) return false;
  state.pick = renderPick(); save();
  pickDraft.hidden = true; // the request changed: the message is prepared again from the new state
  return true;
}
pickForm.addEventListener('input', pickEdited);
pickForm.addEventListener('change', ev => {
  if (!pickEdited(ev)) return;
  if (['ver', 'drive', 'color'].includes(ev.target.name)) track('pick_config', { ver: state.pick.ver, drive: state.pick.drive, color: state.pick.color });
});
pickForm.addEventListener('submit', ev => {
  ev.preventDefault();
  const p = renderPick(), v = CFG.ver[p.ver];
  if (!p.budget.trim()) { q('#pk-err').hidden = false; q('#pk-budget').focus(); return; }
  q('#pk-err').hidden = true;
  const lines = ['Константин, здравствуйте. Хочу поручить подбор автомобиля.',
    'Модель: BMW 3 серии G20, ' + p.ver + ', ' + (p.drive === 'awd' ? 'полный привод xDrive' : 'задний привод') + '.',
    'Цвет: ' + (p.color === 'any' ? 'не важен' : CFG.color[p.color]) + '.',
    'Годы: ' + yearsText(p.years, v.from) + '. Пробег: ' + kmText(p.km) + '.',
    'Где искать: ' + CFG.from[p.from] + '.',
    'Бюджет: ' + fmtMoney(p.budget) + ' ' + p.currency];
  if (p.country.trim()) lines.push('Страна получения: ' + p.country.trim());
  if (p.note.trim()) lines.push('Что ещё важно: ' + p.note.trim());
  state.pick = p; save();
  mountDraft(q('[data-draft]', pickForm), lines.join('\n'), 'pick');
});

for (const d of [dlgCheck]) {
  q('[data-close]', d).addEventListener('click', () => d.close());
  d.addEventListener('click', ev => { if (ev.target === d) d.close(); });
}
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-open]'); if (!b) return;
  ev.preventDefault();
  if (b.dataset.open === 'pick') return openPick();
  const from = b.dataset.from;
  if (from === 'cn' && state.cn?.q1) return openCheck({ from, topic: TOPICS.cn[state.cn.q1] });
  if (from === 'po') return openCheck({ from, topic: TOPICS.po });
  if (b.dataset.topic) return openCheck({ from, topic: b.dataset.topic, ask: true });
  openCheck({ from });
});
document.addEventListener('click', ev => {
  const a = ev.target.closest('[data-utm]'); if (!a) return;
  const [s, m, c, ct] = a.dataset.utm.split('|');
  state.utm = { utm_source: s, utm_medium: m, utm_campaign: c, utm_content: ct }; save();
  track('ad_click', { form: ct });
});

/* ---------------- editorial interactives ---------------- */
function choiceGroup(name, onPick) {
  const group = q('[data-choices="' + name + '"]'); if (!group) return;
  const buttons = qa('button', group);
  const set = v => { buttons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === v))); };
  for (const b of buttons) b.addEventListener('click', () => { set(b.dataset.v); onPick(b.dataset.v); });
  return { set, reset: () => { buttons.forEach(b => b.setAttribute('aria-pressed', 'false')); buttons[0].focus(); } };
}
function answer(host, parts) {
  host.replaceChildren(...parts); host.hidden = false;
}
const p = (t, c) => { const e = document.createElement('p'); e.textContent = t; if (c) e.className = c; return e; };
let db = null;
function setupArticles() {
  const comments = {
    cooling: 'Хороший первый вопрос. Доливки сами по себе ничего не доказывают, но у ряда G20 антифриз может уходить через корпус масляного фильтра. Ответ продавца подскажет, что смотреть на осмотре.',
    oil: 'На 330i уровень проверяют через iDrive. Свежий замер покажет текущий уровень, а вместе с историей доливок станет понятнее расход.',
    motor: 'С этого удобно начинать: по VIN станет ясно исполнение и дата выпуска, а значит, какие проверки и документы BMW относятся к машине.'
  };
  const cnA = q('#cn1-answer'), step2 = q('#cn-step2');
  const g1 = choiceGroup('cn1', v => {
    state.cn = { ...(state.cn || {}), q1: v }; save();
    const pt = db.points.find(x => x.id === v);
    const card = document.createElement('div'); card.className = 'pcard';
    card.append(Object.assign(document.createElement('b'), { textContent: 'Карточка осмотра: ' + pt.title }), p('Что запросить: ' + pt.request), p('Как читать ответ: ' + pt.decision));
    const actions = document.createElement('div'); actions.className = 'row-actions';
    const open = Object.assign(document.createElement('a'), { className: 'btn btn-line', href: '#osmotr-' + v, textContent: 'Открыть в 3D-осмотре' });
    const other = Object.assign(document.createElement('button'), { className: 'btn-link', type: 'button', textContent: 'Посмотреть другой вопрос' });
    other.onclick = () => { cnA.hidden = true; step2.hidden = true; state.cn = {}; save(); g1.reset(); q('#cn-topic').textContent = 'Выбранная тема попадёт в сообщение Константину.'; };
    actions.append(open, other);
    answer(cnA, [p(comments[v], 'comment'), card, actions]);
    step2.hidden = v !== 'cooling';
    q('#cn-topic').textContent = 'В сообщение попадёт тема: ' + TOPICS.cn[v].toLowerCase() + '.';
    track('article_choice', { form: 'cn:' + v });
  });
  const second = {
    wide: 'Общий план сохраняем для контекста. Для вывода нужен крупный план и проверка.',
    proof: 'Эти материалы помогут специалисту установить источник и обсудить стоимость работ.',
    color: 'Цвет на фото зависит от света. Попросим источник следов и историю доливок.'
  };
  choiceGroup('cn2', v => {
    const src = Object.assign(document.createElement('a'), { href: db.sources.cool[1], target: '_blank', rel: 'noopener', textContent: 'Основание: ' + db.sources.cool[0] });
    const srcP = document.createElement('p'); srcP.className = 'fine'; srcP.style.marginTop = '12px'; srcP.append(src);
    answer(q('#cn2-answer'), [p(second[v], 'comment'), srcP]);
    track('article_choice', { form: 'cn2:' + v });
  });
  if (state.cn?.q1) { g1.set(state.cn.q1); q(`[data-choices="cn1"] [data-v="${state.cn.q1}"]`)?.click(); }

  const po = {
    docs: 'Логичная пауза. Сравним дату, пробег и состав работ с объявлением, затем вернёмся к решению.',
    inspect: 'Уточним объём осмотра, доступ к автомобилю и возможность сверить документы на месте.',
    wait: 'Если подтверждения не удаётся получить в нужный срок, можно продолжить поиск. Отсутствие документов фиксируется как открытый вопрос.'
  };
  choiceGroup('po', v => { answer(q('#po-answer'), [p(po[v], 'comment'), p('Причину отказа в реальном кейсе публикуем только после сверки с Константином.', 'fine')]); state.po = v; save(); track('article_choice', { form: 'po:' + v }); });

  const dp = {
    city: { t: 'Для города важнее оснащение, которым пользуетесь каждый день, и его исправность.', qs: ['Какие из нужных опций проверены в работе? Попросите видео: камера, датчики парковки, подогрев.', 'Когда и на каком пробеге было последнее обслуживание? Сверьте с пробегом в объявлении.'] },
    road: { t: 'Для дальних поездок важны посадка, комфорт и подтверждённое обслуживание.', qs: ['Сколько заказ-нарядов с VIN, датой и пробегом есть за последние годы, особенно по маслу и охлаждению?', 'Удобна ли посадка водителю вашего роста? Проверьте на осмотре или попросите фото с разных положений сиденья.'] },
    budget: { t: 'Если бюджет после покупки ограничен, отделите цену машины от ближайших расходов.', qs: ['Сколько стоят работы, которые осмотр покажет как ближайшие? Попросите смету до покупки.', 'Какие расходы будут в первые месяцы: страховка, регистрация, плановое обслуживание? Посчитайте их отдельно от цены.'] }
  };
  const labels = { city: 'каждый день в городе', road: 'дальние поездки', budget: 'ограничен бюджет после покупки' };
  choiceGroup('dp', v => {
    const ol = document.createElement('ol'); ol.className = 'qs';
    for (const t of dp[v].qs) { const li = document.createElement('li'); li.textContent = t; ol.append(li); }
    answer(q('#dp-answer'), [p(dp[v].t, 'comment'), p('Два вопроса, на которые можно получить проверяемый ответ:', 'fine'), ol]);
    state.priority = v; save(); track('article_choice', { form: 'dp:' + v });
  });
  if (state.priority) q(`[data-choices="dp"] [data-v="${state.priority}"]`)?.click();

  const cmp = q('#compare-form');
  q('#cmp-a').value = state.cmp?.a || ''; q('#cmp-b').value = state.cmp?.b || '';
  cmp.addEventListener('input', () => { state.cmp = { a: q('#cmp-a').value, b: q('#cmp-b').value }; save(); });
  cmp.addEventListener('submit', ev => {
    ev.preventDefault();
    const a = q('#cmp-a').value.trim(), b = q('#cmp-b').value.trim();
    if (!a && !b) { q('#cmp-err').hidden = false; q('#cmp-a').focus(); return; }
    q('#cmp-err').hidden = true;
    const lines = ['Константин, здравствуйте. Помогите сравнить два варианта.'];
    if (a) lines.push('Первое объявление: ' + a);
    if (b) lines.push('Второе объявление: ' + b);
    if (state.priority) lines.push('Мой приоритет: ' + labels[state.priority] + '.');
    lines.push('Хочу понять, стоит ли доплачивать.');
    track('request_start', { form: 'compare' });
    mountDraft(q('[data-draft]', cmp), lines.join('\n'), 'compare');
  });
}

/* ---------------- campaign screen ---------------- */
const NAMES = { model_ready: '3D-модель загружена', inspection_point_open: 'открыт пункт осмотра', paint_change: 'смена цвета', ar_open: 'открыт AR', request_start: 'начат запрос', request_draft_ready: 'готов черновик', messenger_open: 'переход в Telegram', ad_click: 'переход из рекламы', article_choice: 'выбор в разборе' };
function renderLog() {
  const host = q('#event-log'); if (!host) return;
  host.replaceChildren(...state.log.map(r => { const li = document.createElement('li'); const t = document.createElement('time'); t.textContent = r.t; li.append(t, (NAMES[r.e] || r.e) + (r.p ? ', ' + r.p : '') + (r.f ? ', ' + r.f : '')); return li; }));
}
function renderMock() {
  q('#mock-draft').textContent = state.lastDraft || 'Константин, здравствуйте. Хочу проверить автомобиль перед покупкой.\nОбъявление: https://…\nГлавный вопрос: Охлаждение.\nСмотрел этот пункт в примере осмотра BMW G20 на вашем сайте.';
}
const campVideo = q('#camp-video');
for (const b of qa('.chapters button')) b.addEventListener('click', () => { campVideo.currentTime = Number(b.dataset.t); campVideo.play().catch(() => {}); });

/* ---------------- the page's moment: the drawing develops into the studio frame ---------------- */
(function develop() {
  const el = q('#develop'); if (!el) return;
  if (reduce.matches) { el.style.setProperty('--d', '1'); return; }
  let on = false, raf = 0;
  const step = () => {
    raf = 0; const r = el.getBoundingClientRect(), vh = innerHeight;
    const t = (vh * .9 - r.top) / (vh * .55);
    el.style.setProperty('--d', Math.max(0, Math.min(1, t)).toFixed(3));
  };
  const onScroll = () => { if (on && !raf) raf = requestAnimationFrame(step); };
  new IntersectionObserver(e => { on = e[0].isIntersecting; if (on) step(); }).observe(el);
  addEventListener('scroll', onScroll, { passive: true });
  el.style.setProperty('--d', '0');
})();

/* ---------------- start ---------------- */
(async function start() {
  // production hosting may pass ?point= or ?zone= and utm_*; the artifact passes only #hash
  const sp = new URLSearchParams(location.search);
  const utm = Object.fromEntries([...sp].filter(([k]) => k.startsWith('utm_')));
  if (Object.keys(utm).length) { state.utm = utm; save(); }
  try {
    const res = await fetch('data/inspection.json'); if (!res.ok) throw Error('data');
    db = await res.json();
    buildTopics(db);
    inspection = initInspection(db, {
      track,
      onLead: point => openCheck({ point }),
      onPoint: () => {}
    });
    setupArticles();
  } catch (e) {
    console.warn(e);
    q('#stage-status').textContent = 'Данные осмотра не загрузились. Откройте страницу через HTTPS или локальный сервер.';
  }
  const pointParam = sp.get('point') || (sp.get('zone') === 'engine' ? 'motor' : null);
  if (pointParam && !location.hash) { try { history.replaceState(null, '', location.pathname + location.search + '#osmotr-' + pointParam); } catch {} }
  route(true);
})();
