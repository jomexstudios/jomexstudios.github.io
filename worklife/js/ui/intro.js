// Intros de arranque: 1) JOMEX Studios (pantalla negra con el logo)  2) WORKLIFE con barra de carga animada de 0 a 100.
// Las imágenes ocupan toda la pantalla (sin franjas laterales ni arriba/abajo): se escalan a «cover».

// Intro de JOMEX Studios: pantalla negra con el logo del estudio, igual que en el resto de apps.
const JOMEX_LOGO = 'img/jomex-logo.png';
const JOMEX_MS = 2200;

// Imagen de la intro de WORKLIFE (941×1672) y posición de su barra de carga en píxeles de la imagen.
const W = 941, H = 1672;
const BAR = { x: 190, y: 915, w: 504, h: 39 };
const PCT = { x: 715, y: 935 };
const LOAD_MS = 3200;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function layer() {
  const el = document.createElement('div');
  el.className = 'intro';
  document.body.append(el);
  return el;
}

async function fadeOut(el) {
  el.classList.add('out');
  await wait(450);
  el.remove();
}

function loadImage(src) {
  return new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
}

async function jomexIntro() {
  const logo = await loadImage(JOMEX_LOGO);
  if (!logo) return;
  const el = layer();
  logo.className = 'intro-jomex';
  logo.alt = 'JOMEX Studios';
  el.append(logo);
  requestAnimationFrame(() => requestAnimationFrame(() => logo.classList.add('in')));
  await wait(JOMEX_MS);
  await fadeOut(el);
}

async function worklifeIntro(ready) {
  const img = await loadImage('img/intro-worklife.jpg');
  if (!img) return;
  const el = layer();
  const stage = document.createElement('div');
  stage.className = 'intro-stage';
  stage.style.width = W + 'px'; stage.style.height = H + 'px';
  img.className = 'intro-art';
  const fill = document.createElement('div');
  fill.className = 'intro-fill';
  Object.assign(fill.style, { left: BAR.x + 'px', top: BAR.y + 'px', height: BAR.h + 'px', width: BAR.h + 'px' });
  const pct = document.createElement('div');
  pct.className = 'intro-pct';
  Object.assign(pct.style, { left: PCT.x + 'px', top: PCT.y + 'px' });
  pct.textContent = '0%';
  stage.append(img, fill, pct);
  el.append(stage);

  // Escala «cover»: la imagen llena siempre la pantalla entera.
  const fit = () => {
    const s = Math.max(innerWidth / W, innerHeight / H);
    stage.style.transform = `translate(${(innerWidth - W * s) / 2}px, ${(innerHeight - H * s) / 2}px) scale(${s})`;
  };
  fit(); addEventListener('resize', fit);

  const t0 = performance.now();
  await new Promise((done) => {
    const step = (now) => {
      const t = Math.min(1, (now - t0) / LOAD_MS);
      const p = Math.round((1 - Math.pow(1 - t, 2)) * 100);
      fill.style.width = Math.max(BAR.h, BAR.w * p / 100) + 'px';
      fill.style.opacity = p === 0 ? 0 : 1;
      pct.textContent = p + '%';
      if (t < 1) requestAnimationFrame(step); else done();
    };
    requestAnimationFrame(step);
  });
  await ready;
  await wait(350);
  removeEventListener('resize', fit);
  await fadeOut(el);
}

// Muestra las intros una vez por sesión del navegador. `ready` es una promesa que indica que la app ya cargó.
export async function playIntros(ready = Promise.resolve()) {
  if (sessionStorage.getItem('wl-intro') === '1') return;
  sessionStorage.setItem('wl-intro', '1');
  const cover = layer(); cover.classList.add('blank');
  await jomexIntro();
  const w = worklifeIntro(ready);
  await wait(60); cover.remove();
  await w;
}
