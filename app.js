const CFG_KEY = 'catalogo_cfg_v1';
const defaultCfg = {
  tituloApp: 'Netbrix',
  tema: 'aurora',
  acento: 'coral',
  mostrarTipo: true,
  mostrarEstado: true
};

let cfg = { ...defaultCfg };
let mediosCache = [];
let franquiciasCache = [];
let vistaActual = 'inicio';
let vistaAnteriorFicha = 'inicio';
let medioActualId = null;
let franquiciaFiltroId = null;
let temporadaFiltroFicha = null;
let modoLista = 'posters';
let ruletaAngulo = 0;
let ruletaCandidatos = [];
let modalAbiertoActual = null;
let pushModalEnHistorial = false;

const LABELS_TIPO = {
  serie: 'Serie',
  pelicula: 'Película',
  anime: 'Anime',
  manga: 'Manga',
  videojuego: 'Videojuego',
  documental: 'Documental',
  otro: 'Otro'
};

const LABELS_ESTADO = {
  pendiente: 'Pendiente',
  en_curso: 'En curso',
  pausado: 'Pausado',
  completado: 'Completado',
  abandonado: 'Abandonado',
  re_consumo: 'Re-consumo'
};

const MODAL_IDS = ['modal-form', 'modal-franquicia', 'modal-capitulo', 'modal-ruleta'];

function uid() {
  return crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + '-' + Math.random().toString(16).slice(2);
}

function escapeHtml(s = '') {
  return String(s).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

function sanitizeUrl(url = '') {
  const limpio = String(url).trim();
  if (!limpio) return '';
  if (limpio.startsWith('data:image/')) return limpio;
  if (limpio.startsWith('./') || limpio.startsWith('/') || !limpio.includes(':')) return limpio;
  try {
    const parsed = new URL(limpio);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.href;
  } catch {
    return '';
  }
  return '';
}

function parsearDesgloseTemporadas(texto = '') {
  const mapa = {};
  const limpio = String(texto).trim();
  if (!limpio) return mapa;
  limpio.split(/[,;\n]+/).forEach((parte) => {
    const match = parte.trim().match(/^(?:[tsTS]\s*)?(\d+)\s*[:=xX]\s*(\d+)$/);
    if (match) {
      const temp = Number(match[1]);
      const cant = Number(match[2]);
      if (Number.isFinite(temp) && temp >= 0 && Number.isFinite(cant) && cant > 0) {
        mapa[temp] = cant;
      }
    }
  });
  return mapa;
}

function parsearSinopsisTemporadas(texto = '') {
  const mapa = {};
  const limpio = String(texto).trim();
  if (!limpio) return mapa;
  limpio.split(/\s*\|\s*|\n+/).forEach((bloque) => {
    const item = bloque.trim();
    if (!item) return;
    const match = item.match(/^(?:[tsTS]\s*)?(\d+)\s*[:=-]\s*(.+)$/);
    if (match) {
      const temp = Number(match[1]);
      const desc = match[2].trim();
      if (Number.isFinite(temp) && temp >= 0 && desc) {
        mapa[temp] = desc;
      }
    }
  });
  return mapa;
}

function cargarCfg() {
  try {
    const raw = JSON.parse(localStorage.getItem(CFG_KEY) || '{}');
    cfg = {
      ...defaultCfg,
      ...raw,
      tituloApp: typeof raw.tituloApp === 'string' && raw.tituloApp.trim() ? raw.tituloApp : defaultCfg.tituloApp
    };
  } catch {
    cfg = { ...defaultCfg };
  }
  aplicarCfgUI();
}

function aplicarCfgUI() {
  document.body.dataset.tema = cfg.tema;
  document.body.dataset.acento = cfg.acento;
  const titulo = (cfg.tituloApp || defaultCfg.tituloApp).trim() || defaultCfg.tituloApp;
  document.title = titulo;

  const logo = document.getElementById('app-logo');
  if (logo) logo.textContent = titulo;

  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  const setChk = (id, v) => { const el = document.getElementById(id); if (el) el.checked = !!v; };
  setVal('cfg-titulo-app', titulo);
  setVal('cfg-tema', cfg.tema);
  setVal('cfg-acento', cfg.acento);
  setChk('cfg-mostrar-tipo', cfg.mostrarTipo);
  setChk('cfg-mostrar-estado', cfg.mostrarEstado);

  const fTipo = document.getElementById('filtro-tipo');
  const fEstado = document.getElementById('filtro-estado');
  if (fTipo) fTipo.hidden = !cfg.mostrarTipo;
  if (fEstado) fEstado.hidden = !cfg.mostrarEstado;
}

function ocultarModalesDOM() {
  MODAL_IDS.forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.hidden = true;
  });
  modalAbiertoActual = null;
}

function abrirModal(modalId) {
  ocultarModalesDOM();
  const el = document.getElementById(modalId);
  if (el) el.hidden = false;
  modalAbiertoActual = modalId;
  if (!pushModalEnHistorial) {
    history.pushState({ vista: vistaActual, medioId: medioActualId, franquiciaFiltroId, modal: true }, '', window.location.hash || `#${vistaActual}`);
    pushModalEnHistorial = true;
  }
}

function cerrarModalUI() {
  const teniaPush = pushModalEnHistorial;
  ocultarModalesDOM();
  pushModalEnHistorial = false;
  if (teniaPush) {
    history.back();
  }
}

async function comprimirImagen(file, maxSize = 600, calidad = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const escala = Math.min(1, maxSize / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * escala);
        canvas.height = Math.round(img.height * escala);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', calidad));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function refrescarCaches() {
  [mediosCache, franquiciasCache] = await Promise.all([
    dbGetAll('medios'),
    dbGetAll('franquicias')
  ]);
}

function cambiarVista(nombre, pushHash = true, mantenerFiltro = false) {
  ocultarModalesDOM();
  pushModalEnHistorial = false;

  if (nombre !== 'lista' && nombre !== 'ficha' && !mantenerFiltro) {
    franquiciaFiltroId = null;
  } else if (nombre === 'lista' && !mantenerFiltro) {
    franquiciaFiltroId = null;
  }

  if (nombre !== 'ficha') {
    vistaAnteriorFicha = nombre;
    temporadaFiltroFicha = null;
  }

  vistaActual = nombre;
  document.querySelectorAll('.vista').forEach((v) => { v.hidden = true; });
  const destino = document.getElementById(`vista-${nombre}`);
  if (destino) destino.hidden = false;

  document.querySelectorAll('header nav button, .bottom-nav button').forEach((btn) => {
    btn.classList.toggle('activo', btn.dataset.vista === nombre);
  });

  const filtroDestino = nombre === 'lista' ? franquiciaFiltroId : null;
  const estadoActual = window.history.state || {};
  const sinCambios =
    estadoActual.vista === nombre &&
    (estadoActual.franquiciaFiltroId || null) === (filtroDestino || null) &&
    (nombre !== 'ficha' || estadoActual.medioId === medioActualId) &&
    !estadoActual.modal;

  const targetHash = nombre === 'ficha' && medioActualId ? `#ficha-${medioActualId}` : `#${nombre}`;
  const state = { vista: nombre, medioId: medioActualId, franquiciaFiltroId: filtroDestino, modal: false };

  if (!pushHash || sinCambios) {
    history.replaceState(state, '', targetHash);
  } else {
    history.pushState(state, '', targetHash);
  }

  if (nombre === 'inicio') renderInicio();
  if (nombre === 'lista') renderLista();
  if (nombre === 'franquicias') renderFranquicias();
}

function renderPoster(url, titulo) {
  const safe = sanitizeUrl(url);
  if (safe) {
    return `<img src="${escapeHtml(safe)}" alt="${escapeHtml(titulo)}" loading="lazy">`;
  }
  return `<div class="poster-vacio">${escapeHtml(titulo.slice(0, 2).toUpperCase())}</div>`;
}

function crearTarjetaMedio(m) {
  const card = document.createElement('article');
  card.className = 'card-medio';
  card.dataset.id = m.id;
  const fr = franquiciasCache.find((f) => f.id === m.franquicia_id);
  const tipoLabel = escapeHtml(LABELS_TIPO[m.tipo] || m.tipo);
  const estadoLabel = escapeHtml(LABELS_ESTADO[m.estado] || m.estado);
  card.innerHTML = `
    <div class="card-poster">${renderPoster(m.portada, m.titulo)}</div>
    <div class="card-body">
      <span class="badge">${tipoLabel}</span>
      <h3>${escapeHtml(m.titulo)}</h3>
      <small>${fr ? escapeHtml(fr.nombre) : 'Independiente'} · ${estadoLabel}</small>
    </div>
  `;
  card.addEventListener('click', () => abrirFicha(m.id));
  return card;
}

function renderInicio() {
  const enCurso = mediosCache.filter((m) => m.estado === 'en_curso');
  const pendientes = mediosCache.filter((m) => m.estado === 'pendiente');
  const heroDestacado = enCurso[0] || pendientes[0] || mediosCache[0];

  const heroTipo = document.getElementById('hero-tipo');
  const heroTitulo = document.getElementById('hero-titulo');
  const heroSinopsis = document.getElementById('hero-sinopsis');
  const heroBtns = document.getElementById('hero-btns');
  const btnHeroVer = document.getElementById('btn-hero-ver');

  if (heroDestacado) {
    heroTipo.textContent = `${LABELS_TIPO[heroDestacado.tipo] || heroDestacado.tipo} · ${LABELS_ESTADO[heroDestacado.estado] || ''}`;
    heroTitulo.textContent = heroDestacado.titulo;
    heroSinopsis.textContent = heroDestacado.sinopsis || 'Sin sinopsis registrada.';
    heroBtns.hidden = false;
    btnHeroVer.onclick = () => abrirFicha(heroDestacado.id);
  } else {
    heroTipo.textContent = 'Qué ver hoy';
    heroTitulo.textContent = 'Tu catálogo empieza aquí';
    heroSinopsis.textContent = 'Agrega tu primera serie, película, anime, manga o videojuego con "+ Nuevo".';
    heroBtns.hidden = true;
  }

  const fillCarrusel = (id, items) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = '';
    if (!items.length) {
      el.innerHTML = '<p class="vacio-msg">Nada por aquí todavía.</p>';
      return;
    }
    items.slice(0, 10).forEach((m) => el.appendChild(crearTarjetaMedio(m)));
  };

  fillCarrusel('carrusel-en-curso', enCurso);
  fillCarrusel('carrusel-pendientes', pendientes);

  const cFr = document.getElementById('carrusel-franquicias-home');
  if (cFr) {
    cFr.innerHTML = '';
    if (!franquiciasCache.length) {
      cFr.innerHTML = '<p class="vacio-msg">Crea una franquicia para agrupar tus sagas.</p>';
    } else {
      franquiciasCache.slice(0, 8).forEach((fr) => {
        const card = document.createElement('article');
        card.className = 'card-medio card-franquicia';
        card.innerHTML = `
          <div class="card-poster">${renderPoster(fr.portada, fr.nombre)}</div>
          <div class="card-body">
            <span class="badge">Franquicia</span>
            <h3>${escapeHtml(fr.nombre)}</h3>
          </div>
        `;
        card.addEventListener('click', () => abrirFranquiciaEnLista(fr.id));
        cFr.appendChild(card);
      });
    }
  }
}

function abrirFranquiciaEnLista(franquiciaId) {
  franquiciaFiltroId = franquiciaId;
  const bus = document.getElementById('buscador');
  if (bus) bus.value = '';
  cambiarVista('lista', true, true);
}

function renderLista() {
  const cont = document.getElementById('contenedor-lista');
  if (!cont) return;

  const frActiva = franquiciaFiltroId
    ? franquiciasCache.find((f) => f.id === franquiciaFiltroId)
    : null;

  if (franquiciaFiltroId && !frActiva) {
    franquiciaFiltroId = null;
    const actual = window.history.state || {};
    history.replaceState({ ...actual, franquiciaFiltroId: null }, '', window.location.hash || '#lista');
  }

  const q = (document.getElementById('buscador')?.value || '').trim().toLowerCase();
  const tipo = document.getElementById('filtro-tipo')?.value || '';
  const estado = document.getElementById('filtro-estado')?.value || '';
  const orden = document.getElementById('orden-lista')?.value || 'reciente';

  const tituloLista = document.getElementById('titulo-lista');
  const btnEditarFr = document.getElementById('btn-editar-franquicia-filtro');
  if (tituloLista) tituloLista.textContent = frActiva ? `Franquicia: ${frActiva.nombre}` : 'Mi lista';
  if (btnEditarFr) {
    btnEditarFr.hidden = !frActiva;
    btnEditarFr.onclick = () => frActiva && abrirModalFranquicia(frActiva);
  }

  let lista = mediosCache.filter((m) => {
    if (franquiciaFiltroId && m.franquicia_id !== franquiciaFiltroId) return false;
    const fr = franquiciasCache.find((f) => f.id === m.franquicia_id);
    const matchQ = !q ||
      m.titulo.toLowerCase().includes(q) ||
      (m.sinopsis || '').toLowerCase().includes(q) ||
      (m.sinopsis_temporadas || '').toLowerCase().includes(q) ||
      (fr?.nombre || '').toLowerCase().includes(q);
    return matchQ && (!tipo || m.tipo === tipo) && (!estado || m.estado === estado);
  });

  if (orden === 'titulo') lista.sort((a, b) => a.titulo.localeCompare(b.titulo));
  else if (orden === 'estado') lista.sort((a, b) => (a.estado || '').localeCompare(b.estado || ''));
  else lista.sort((a, b) => (b.actualizado_en || 0) - (a.actualizado_en || 0));

  cont.className = modoLista === 'compacta' ? 'grid-resultados lista-compacta' : 'grid-resultados';
  cont.innerHTML = '';
  if (!lista.length) {
    cont.innerHTML = '<p class="vacio-msg">No hay títulos que coincidan con el filtro.</p>';
    return;
  }
  lista.forEach((m) => cont.appendChild(crearTarjetaMedio(m)));
}

function renderFranquicias() {
  const cont = document.getElementById('lista-franquicias');
  if (!cont) return;
  cont.innerHTML = '';
  if (!franquiciasCache.length) {
    cont.innerHTML = '<p class="vacio-msg">Aún no tienes franquicias creadas.</p>';
    return;
  }
  franquiciasCache.forEach((fr) => {
    const hijos = mediosCache.filter((m) => m.franquicia_id === fr.id);
    const card = document.createElement('article');
    card.className = 'card-medio card-franquicia';
    card.innerHTML = `
      <div class="card-poster">${renderPoster(fr.portada, fr.nombre)}</div>
      <div class="card-body">
        <span class="badge">${hijos.length} título(s)</span>
        <h3>${escapeHtml(fr.nombre)}</h3>
        <small>${escapeHtml(fr.descripcion || 'Ver títulos · Toca para abrir')}</small>
      </div>
    `;
    card.addEventListener('click', () => abrirFranquiciaEnLista(fr.id));
    cont.appendChild(card);
  });
}

async function registrarHistorial(medioId, texto) {
  await dbPut('historial_progreso', {
    id: uid(),
    medio_id: medioId,
    texto,
    fecha: Date.now()
  });
}

async function sincronizarProgresoDesdeCapitulos(medioId, temporadaPreferida = null) {
  const medio = await dbGet('medios', medioId);
  if (!medio) return;
  const caps = (await dbGetAll('capitulos_detalle')).filter((c) => c.medio_id === medioId);

  const tempObjetivo = temporadaPreferida !== null && Number.isFinite(Number(temporadaPreferida))
    ? Number(temporadaPreferida)
    : (Number.isFinite(Number(medio.temporada_actual)) ? Number(medio.temporada_actual) : 1);

  medio.temporada_actual = tempObjetivo;

  const capsTemp = caps.filter(
    (c) => (Number.isFinite(Number(c.temporada)) ? Number(c.temporada) : 1) === tempObjetivo
  );
  const vistosTemp = capsTemp.filter((c) => c.visto);
  medio.episodio_actual = vistosTemp.reduce((max, c) => Math.max(max, Number(c.numero) || 0), 0);
  medio.actualizado_en = Date.now();

  await dbPut('medios', medio);
  await refrescarCaches();
}

function renderizarSinopsisTemporadaActiva(medio) {
  const box = document.getElementById('ficha-sinopsis-temp');
  if (!box) return;

  const mapa = parsearSinopsisTemporadas(medio?.sinopsis_temporadas || '');
  const temps = Object.keys(mapa).map(Number).sort((a, b) => a - b);

  if (!temps.length) {
    box.hidden = true;
    box.innerHTML = '';
    return;
  }

  box.hidden = false;
  if (temporadaFiltroFicha !== null) {
    const desc = mapa[temporadaFiltroFicha];
    box.innerHTML = desc
      ? `<strong>Sinopsis T${temporadaFiltroFicha}:</strong> ${escapeHtml(desc)}`
      : `<strong>Sinopsis T${temporadaFiltroFicha}:</strong> Sin sinopsis registrada para esta temporada.`;
    return;
  }

  box.innerHTML = temps
    .map((t) => `<p><strong>T${t}:</strong> ${escapeHtml(mapa[t])}</p>`)
    .join('');
}

async function abrirFicha(id, pushHash = true) {
  const m = await dbGet('medios', id);
  if (!m) return;
  if (medioActualId !== m.id) {
    temporadaFiltroFicha = null;
  }
  medioActualId = m.id;

  const fr = franquiciasCache.find((f) => f.id === m.franquicia_id);
  document.getElementById('ficha-tipo').textContent = LABELS_TIPO[m.tipo] || m.tipo;
  document.getElementById('ficha-titulo').textContent = m.titulo;
  document.getElementById('ficha-franquicia-txt').textContent = `Franquicia / Saga: ${fr ? fr.nombre : 'Independiente'}`;
  document.getElementById('ficha-sinopsis').textContent = m.sinopsis || 'Sin sinopsis.';
  document.getElementById('ficha-estado-select').value = m.estado;
  document.getElementById('ficha-poster').innerHTML = renderPoster(m.portada, m.titulo);

  const metricas = document.getElementById('ficha-metricas');
  const chips = [];
  if (['serie', 'anime', 'documental', 'otro'].includes(m.tipo)) {
    const temp = Number.isFinite(Number(m.temporada_actual)) ? Number(m.temporada_actual) : 1;
    chips.push(`Saga/Temp: ${temp}`);
    chips.push(`Ep actual: ${m.episodio_actual || 0}`);
    if (m.episodios_totales) chips.push(`Total eps: ${m.episodios_totales}`);
  } else if (m.tipo === 'manga') {
    chips.push(`Tomo: ${m.tomo_actual || 0}`);
    chips.push(`Cap: ${m.capitulo_actual || 0}`);
    if (m.capitulos_totales) chips.push(`Total caps: ${m.capitulos_totales}`);
  } else if (m.tipo === 'videojuego') {
    chips.push(`Historia: ${m.pct_historia || 0}%`);
    chips.push(`General: ${m.pct_general || 0}%`);
    chips.push(`Logros: ${m.logros_obtenidos || 0}/${m.logros_totales || 0}`);
  } else if (m.tipo === 'pelicula') {
    if (m.duracion_min) chips.push(`Duración: ${m.duracion_min} min`);
    if (m.director) chips.push(`Director: ${m.director}`);
  }
  metricas.innerHTML = chips.map((c) => `<span class="chip">${escapeHtml(c)}</span>`).join('');

  renderizarSinopsisTemporadaActiva(m);

  const esEpisodico = ['serie', 'anime', 'documental', 'otro'].includes(m.tipo);
  document.getElementById('seccion-capitulos').hidden = !esEpisodico;

  await renderizarCapitulos(m.id, m);
  await renderizarHistorial(m.id);
  cambiarVista('ficha', pushHash, true);
}

function renderizarDesgloseTemporadas(todos, medioId, medioObj = null) {
  const cont = document.getElementById('ficha-desglose-temps');
  if (!cont) return;

  const porTemp = new Map();
  todos.forEach((c) => {
    const t = Number.isFinite(Number(c.temporada)) ? Number(c.temporada) : 1;
    if (!porTemp.has(t)) porTemp.set(t, { total: 0, vistos: 0 });
    const entry = porTemp.get(t);
    entry.total++;
    if (c.visto) entry.vistos++;
  });

  if (porTemp.size === 0) {
    cont.hidden = true;
    cont.innerHTML = '';
    return;
  }

  cont.hidden = false;
  const tempsOrdenadas = Array.from(porTemp.keys()).sort((a, b) => a - b);
  cont.innerHTML = '';

  const btnTodas = document.createElement('button');
  btnTodas.type = 'button';
  btnTodas.className = `temp-chip ${temporadaFiltroFicha === null ? 'activo' : ''}`;
  btnTodas.textContent = `Todas (${todos.filter((c) => c.visto).length}/${todos.length})`;
  btnTodas.addEventListener('click', () => {
    temporadaFiltroFicha = null;
    if (medioObj) renderizarSinopsisTemporadaActiva(medioObj);
    renderizarCapitulos(medioId, medioObj);
  });
  cont.appendChild(btnTodas);

  tempsOrdenadas.forEach((t) => {
    const data = porTemp.get(t);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `temp-chip ${temporadaFiltroFicha === t ? 'activo' : ''}`;
    btn.textContent = `T${t}: ${data.vistos}/${data.total}`;
    btn.addEventListener('click', () => {
      temporadaFiltroFicha = temporadaFiltroFicha === t ? null : t;
      if (medioObj) renderizarSinopsisTemporadaActiva(medioObj);
      renderizarCapitulos(medioId, medioObj);
    });
    cont.appendChild(btn);
  });
}

async function renderizarCapitulos(medioId, medioObj = null) {
  const medio = medioObj || await dbGet('medios', medioId);
  const todos = (await dbGetAll('capitulos_detalle')).filter((c) => c.medio_id === medioId);
  todos.sort((a, b) => (Number(a.temporada) - Number(b.temporada)) || (Number(a.numero) - Number(b.numero)));

  const vistosCount = todos.filter((c) => c.visto).length;
  const totalCount = todos.length;
  document.getElementById('ficha-capitulos-resumen').textContent = `${vistosCount} / ${totalCount} vistos`;

  const wrap = document.getElementById('barra-progreso-wrap');
  const fill = document.getElementById('barra-progreso-fill');
  if (totalCount > 0) {
    wrap.hidden = false;
    fill.style.width = `${Math.round((vistosCount / totalCount) * 100)}%`;
  } else {
    wrap.hidden = true;
  }

  renderizarDesgloseTemporadas(todos, medioId, medio);
  if (medio) renderizarSinopsisTemporadaActiva(medio);

  const filtro = document.getElementById('filtro-caps-visto')?.value || 'todos';
  const filtrados = todos.filter((c) => {
    const t = Number.isFinite(Number(c.temporada)) ? Number(c.temporada) : 1;
    if (temporadaFiltroFicha !== null && t !== temporadaFiltroFicha) return false;
    if (filtro === 'vistos') return c.visto;
    if (filtro === 'pendientes') return !c.visto;
    return true;
  });

  const cont = document.getElementById('lista-capitulos');
  cont.innerHTML = '';
  if (!filtrados.length) {
    cont.innerHTML = '<p class="vacio-msg">No hay capítulos en este filtro.</p>';
    return;
  }

  filtrados.forEach((cap) => {
    const temp = Number.isFinite(Number(cap.temporada)) ? Number(cap.temporada) : 1;
    const imgSafe = sanitizeUrl(cap.imagen || '');
    const item = document.createElement('div');
    item.className = `cap-card ${cap.visto ? 'visto' : 'no-visto'}`;
    item.innerHTML = `
      <div class="cap-main">
        <input type="checkbox" class="cap-check" ${cap.visto ? 'checked' : ''} aria-label="Marcar capítulo">
        ${imgSafe ? `<img class="cap-thumb" src="${escapeHtml(imgSafe)}" alt="${escapeHtml(cap.nombre)}" loading="lazy">` : ''}
        <div class="cap-info">
          <div class="cap-meta">
            <span class="cap-codigo">T${escapeHtml(temp)} · Ep. ${escapeHtml(cap.numero)}</span>
            <span class="cap-estado ${cap.visto ? 'es-visto' : 'es-pendiente'}">${cap.visto ? 'Visto' : 'No visto'}</span>
          </div>
          <strong class="cap-titulo">${escapeHtml(cap.nombre)}</strong>
          ${cap.notas ? `<p class="cap-desc">${escapeHtml(cap.notas)}</p>` : ''}
        </div>
      </div>
      <div class="cap-acciones">
        <button type="button" class="btn-sec btn-editar-cap">Editar</button>
      </div>
    `;
    item.querySelector('input[type="checkbox"]').addEventListener('change', async (e) => {
      cap.visto = e.target.checked;
      await dbPut('capitulos_detalle', cap);
      await registrarHistorial(medioId, `${cap.visto ? 'Vio' : 'Desmarcó'} S${temp} #${cap.numero}`);
      await sincronizarProgresoDesdeCapitulos(medioId, temp);
      await abrirFicha(medioId, false);
    });
    item.querySelector('.btn-editar-cap').addEventListener('click', () => abrirModalCapitulo(cap));
    cont.appendChild(item);
  });
}

async function renderizarHistorial(medioId) {
  const items = (await dbGetAll('historial_progreso'))
    .filter((h) => h.medio_id === medioId)
    .sort((a, b) => b.fecha - a.fecha)
    .slice(0, 12);

  const ul = document.getElementById('ficha-historial');
  ul.innerHTML = items.length
    ? items.map((h) => `<li><span>${escapeHtml(h.texto)}</span><small>${new Date(h.fecha).toLocaleString()}</small></li>`).join('')
    : '<li class="vacio-msg">Sin movimientos recientes.</li>';
}

async function cargarSelectFranquicias(selectedId = '') {
  const sel = document.getElementById('f-franquicia');
  if (!sel) return;
  sel.innerHTML = '<option value="">Ninguna / Independiente</option>';
  franquiciasCache.forEach((fr) => {
    const opt = document.createElement('option');
    opt.value = fr.id;
    opt.textContent = fr.nombre;
    if (fr.id === selectedId) opt.selected = true;
    sel.appendChild(opt);
  });
}

function actualizarBloquesTipo(tipo) {
  const esEpisodico = ['serie', 'anime', 'documental', 'otro'].includes(tipo);
  document.getElementById('bloque-episodico').hidden = !esEpisodico;
  document.getElementById('bloque-manga').hidden = tipo !== 'manga';
  document.getElementById('bloque-videojuego').hidden = tipo !== 'videojuego';
  document.getElementById('bloque-pelicula').hidden = tipo !== 'pelicula';
}

async function abrirModalMedio(medio = null) {
  await cargarSelectFranquicias(medio?.franquicia_id || '');
  const tempVal = medio && Number.isFinite(Number(medio.temporada_actual)) ? Number(medio.temporada_actual) : 1;
  document.getElementById('modal-titulo').textContent = medio ? 'Editar registro' : 'Nuevo registro';
  document.getElementById('medio-id').value = medio?.id || '';
  document.getElementById('f-titulo').value = medio?.titulo || '';
  document.getElementById('f-tipo').value = medio?.tipo || 'serie';
  document.getElementById('f-estado').value = medio?.estado || 'pendiente';
  document.getElementById('f-portada').value = medio?.portada || '';
  document.getElementById('f-portada-file').value = '';
  document.getElementById('f-sinopsis').value = medio?.sinopsis || '';
  document.getElementById('f-temp-act').value = tempVal;
  document.getElementById('f-ep-act').value = medio?.episodio_actual || 0;
  document.getElementById('f-ep-tot').value = medio?.episodios_totales || '';
  const inputDesglose = document.getElementById('f-desglose-temps');
  if (inputDesglose) inputDesglose.value = medio?.desglose_temporadas || '';
  const inputSinopsisTemps = document.getElementById('f-sinopsis-temps');
  if (inputSinopsisTemps) inputSinopsisTemps.value = medio?.sinopsis_temporadas || '';
  document.getElementById('f-tomo-act').value = medio?.tomo_actual || 0;
  document.getElementById('f-cap-act').value = medio?.capitulo_actual || 0;
  document.getElementById('f-cap-tot').value = medio?.capitulos_totales || '';
  document.getElementById('f-pct-hist').value = medio?.pct_historia || 0;
  document.getElementById('f-pct-gen').value = medio?.pct_general || 0;
  document.getElementById('f-log-obt').value = medio?.logros_obtenidos || 0;
  document.getElementById('f-log-tot').value = medio?.logros_totales || 0;
  document.getElementById('f-duracion').value = medio?.duracion_min || '';
  document.getElementById('f-director').value = medio?.director || '';

  actualizarBloquesTipo(document.getElementById('f-tipo').value);
  abrirModal('modal-form');
}

async function generarCapitulosParaTemporada(medio, temp, totalEpisodios) {
  const total = Math.max(0, Number(totalEpisodios) || 0);
  if (!total) return 0;

  const autoMap = { ...(medio.autogenerado_hasta || {}) };
  const borradosMap = { ...(medio.eliminados_caps || {}) };
  const borradosTemp = new Set((borradosMap[temp] || []).map(Number));

  const existentes = (await dbGetAll('capitulos_detalle'))
    .filter((c) => c.medio_id === medio.id && Number(c.temporada) === temp);
  const maxExistente = existentes.reduce((max, c) => Math.max(max, Number(c.numero) || 0), 0);

  const tieneRegistroPrevio = Object.prototype.hasOwnProperty.call(autoMap, temp);
  const prevGenerado = tieneRegistroPrevio ? Number(autoMap[temp] || 0) : maxExistente;
  const inicio = Math.max(1, prevGenerado + 1);

  if (inicio > total) {
    autoMap[temp] = Math.max(prevGenerado, total);
    medio.autogenerado_hasta = autoMap;
    return 0;
  }

  const numsExistentes = new Set(existentes.map((c) => Number(c.numero)));
  let creados = 0;
  for (let n = inicio; n <= total; n++) {
    if (!numsExistentes.has(n) && !borradosTemp.has(n)) {
      await dbPut('capitulos_detalle', {
        id: uid(),
        medio_id: medio.id,
        temporada: temp,
        numero: n,
        nombre: `Episodio ${n}`,
        fecha: '',
        visto: false,
        imagen: '',
        notas: ''
      });
      creados++;
    }
  }

  autoMap[temp] = Math.max(prevGenerado, total);
  medio.autogenerado_hasta = autoMap;
  return creados;
}

async function generarCapitulosAutomaticos(medio, totalEpisodios, desgloseMapa = {}) {
  const entradas = Object.entries(desgloseMapa);
  if (entradas.length > 0) {
    const totalEstimado = entradas.reduce((acc, [, cant]) => acc + Number(cant), 0);
    if (totalEstimado > 250) {
      const ok = confirm(`Vas a generar hasta ${totalEstimado} capítulos en ${entradas.length} temporada(s). ¿Continuar?`);
      if (!ok) return;
    }
    let creadosTotal = 0;
    for (const [tStr, cant] of entradas) {
      creadosTotal += await generarCapitulosParaTemporada(medio, Number(tStr), Number(cant));
    }
    await dbPut('medios', medio);
    if (creadosTotal > 0) {
      await registrarHistorial(medio.id, `Generó ${creadosTotal} capítulo(s) en ${entradas.length} temporada(s)`);
    }
    return;
  }

  const temp = Number.isFinite(Number(medio.temporada_actual)) ? Number(medio.temporada_actual) : 1;
  const total = Math.max(0, Number(totalEpisodios) || 0);
  if (!total) return;

  if (total > 150) {
    const ok = confirm(`Vas a generar hasta ${total} capítulos para la saga/temporada ${temp}. ¿Continuar?`);
    if (!ok) return;
  }
  const creados = await generarCapitulosParaTemporada(medio, temp, total);
  await dbPut('medios', medio);
  if (creados > 0) {
    await registrarHistorial(medio.id, `Generó ${creados} capítulo(s) en S${temp}`);
  }
}

function abrirModalFranquicia(fr = null) {
  document.getElementById('modal-franquicia-titulo').textContent = fr ? 'Editar franquicia' : 'Nueva franquicia';
  document.getElementById('fr-id').value = fr?.id || '';
  document.getElementById('fr-nombre').value = fr?.nombre || '';
  document.getElementById('fr-portada').value = fr?.portada || '';
  document.getElementById('fr-portada-file').value = '';
  document.getElementById('fr-descripcion').value = fr?.descripcion || '';
  document.getElementById('btn-eliminar-franquicia').hidden = !fr;
  abrirModal('modal-franquicia');
}

function abrirModalCapitulo(cap = null) {
  const temp = cap && Number.isFinite(Number(cap.temporada)) ? Number(cap.temporada) : (temporadaFiltroFicha ?? 1);
  document.getElementById('modal-cap-titulo').textContent = cap ? 'Editar capítulo' : 'Agregar capítulo';
  document.getElementById('cap-id').value = cap?.id || '';
  document.getElementById('cap-temp').value = temp;
  document.getElementById('cap-num').value = cap?.numero || 1;
  document.getElementById('cap-nombre').value = cap?.nombre || '';
  document.getElementById('cap-fecha').value = cap?.fecha || '';
  document.getElementById('cap-visto').checked = !!cap?.visto;
  document.getElementById('cap-imagen').value = cap?.imagen || '';
  document.getElementById('cap-imagen-file').value = '';
  document.getElementById('cap-notas').value = cap?.notas || '';
  document.getElementById('btn-eliminar-cap').hidden = !cap;
  abrirModal('modal-capitulo');
}

function dibujarRuleta() {
  const canvas = document.getElementById('canvas-ruleta');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  const r = cx - 6;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (!ruletaCandidatos.length) {
    ctx.fillStyle = '#22263e';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  const paleta = ['#ff3366', '#6c5ce7', '#00cec9', '#fdcb6e', '#e17055', '#0984e3'];
  const step = (Math.PI * 2) / ruletaCandidatos.length;

  ruletaCandidatos.forEach((item, i) => {
    const start = ruletaAngulo + i * step;
    const end = start + step;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, start, end);
    ctx.fillStyle = paleta[i % paleta.length];
    ctx.fill();
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(start + step / 2);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(item.titulo.slice(0, 14), r * 0.32, 4);
    ctx.restore();
  });
}

function prepararRuleta() {
  const estado = document.getElementById('ruleta-estado').value;
  const tipo = document.getElementById('ruleta-tipo').value;
  ruletaCandidatos = mediosCache.filter((m) => (!estado || m.estado === estado) && (!tipo || m.tipo === tipo));
  document.getElementById('btn-ruleta-abrir').hidden = true;
  document.getElementById('ruleta-resultado').textContent = ruletaCandidatos.length
    ? `${ruletaCandidatos.length} opción(es) lista(s). Toca "Girar".`
    : 'No hay títulos con ese filtro.';
  dibujarRuleta();
}

function wireEventos() {
  document.querySelectorAll('header nav button, .bottom-nav button').forEach((btn) => {
    btn.addEventListener('click', () => cambiarVista(btn.dataset.vista, true, false));
  });

  window.addEventListener('popstate', (e) => {
    if (modalAbiertoActual) {
      ocultarModalesDOM();
      pushModalEnHistorial = false;
      return;
    }
    const state = e.state;
    if (state) {
      franquiciaFiltroId = state.franquiciaFiltroId || null;
      medioActualId = state.medioId || null;
      if (state.vista === 'ficha' && state.medioId) {
        abrirFicha(state.medioId, false);
      } else {
        cambiarVista(state.vista || 'inicio', false, true);
      }
      return;
    }
    const h = (window.location.hash || '#inicio').replace('#', '');
    if (h.startsWith('ficha-')) abrirFicha(h.replace('ficha-', ''), false);
    else cambiarVista(['inicio', 'lista', 'franquicias', 'ajustes'].includes(h) ? h : 'inicio', false);
  });

  document.getElementById('btn-nuevo').addEventListener('click', () => abrirModalMedio());
  document.getElementById('f-tipo').addEventListener('change', (e) => actualizarBloquesTipo(e.target.value));
  document.getElementById('btn-cerrar-modal').addEventListener('click', () => cerrarModalUI());

  document.getElementById('f-portada-file').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (file) document.getElementById('f-portada').value = await comprimirImagen(file);
  });

  document.getElementById('form-medio').addEventListener('submit', async (e) => {
    e.preventDefault();
    const idExistente = document.getElementById('medio-id').value;
    const anterior = idExistente ? await dbGet('medios', idExistente) : null;
    const tipo = document.getElementById('f-tipo').value;
    const tempRaw = Number(document.getElementById('f-temp-act').value);
    const tempAct = Number.isFinite(tempRaw) && tempRaw >= 0 ? tempRaw : 1;
    const epTot = Number(document.getElementById('f-ep-tot').value) || 0;
    const desgloseTxt = (document.getElementById('f-desglose-temps')?.value || '').trim();
    const desgloseMapa = parsearDesgloseTemporadas(desgloseTxt);
    const sinopsisTempsTxt = (document.getElementById('f-sinopsis-temps')?.value || '').trim();

    const medio = {
      id: idExistente || uid(),
      titulo: document.getElementById('f-titulo').value.trim(),
      tipo,
      estado: document.getElementById('f-estado').value,
      franquicia_id: document.getElementById('f-franquicia').value || null,
      portada: sanitizeUrl(document.getElementById('f-portada').value),
      sinopsis: document.getElementById('f-sinopsis').value.trim(),
      temporada_actual: tempAct,
      episodio_actual: Number(document.getElementById('f-ep-act').value) || 0,
      episodios_totales: epTot,
      desglose_temporadas: desgloseTxt,
      sinopsis_temporadas: sinopsisTempsTxt,
      autogenerado_hasta: anterior?.autogenerado_hasta || {},
      eliminados_caps: anterior?.eliminados_caps || {},
      tomo_actual: Number(document.getElementById('f-tomo-act').value) || 0,
      capitulo_actual: Number(document.getElementById('f-cap-act').value) || 0,
      capitulos_totales: Number(document.getElementById('f-cap-tot').value) || 0,
      pct_historia: Number(document.getElementById('f-pct-hist').value) || 0,
      pct_general: Number(document.getElementById('f-pct-gen').value) || 0,
      logros_obtenidos: tipo === 'videojuego' ? (Number(document.getElementById('f-log-obt').value) || 0) : 0,
      logros_totales: tipo === 'videojuego' ? (Number(document.getElementById('f-log-tot').value) || 0) : 0,
      duracion_min: Number(document.getElementById('f-duracion').value) || 0,
      director: document.getElementById('f-director').value.trim(),
      creado_en: anterior?.creado_en || Date.now(),
      actualizado_en: Date.now()
    };

    await dbPut('medios', medio);
    await registrarHistorial(medio.id, anterior ? 'Editó los detalles' : 'Agregó el registro');
    if (['serie', 'anime', 'documental', 'otro'].includes(tipo) && (epTot > 0 || Object.keys(desgloseMapa).length > 0)) {
      await generarCapitulosAutomaticos(medio, epTot, desgloseMapa);
    }

    cerrarModalUI();
    await refrescarCaches();
    renderInicio();
    renderLista();
    if (medioActualId === medio.id) await abrirFicha(medio.id, false);
  });

  // Franquicias
  document.getElementById('btn-nueva-franquicia').addEventListener('click', () => abrirModalFranquicia());
  document.getElementById('btn-cerrar-franquicia').addEventListener('click', () => cerrarModalUI());
  document.getElementById('fr-portada-file').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (file) document.getElementById('fr-portada').value = await comprimirImagen(file);
  });

  document.getElementById('form-franquicia').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('fr-id').value || uid();
    await dbPut('franquicias', {
      id,
      nombre: document.getElementById('fr-nombre').value.trim(),
      portada: sanitizeUrl(document.getElementById('fr-portada').value),
      descripcion: document.getElementById('fr-descripcion').value.trim()
    });
    cerrarModalUI();
    await refrescarCaches();
    renderFranquicias();
    renderLista();
    renderInicio();
  });

  document.getElementById('btn-eliminar-franquicia').addEventListener('click', async () => {
    const id = document.getElementById('fr-id').value;
    if (!id || !confirm('¿Eliminar esta franquicia? Sus títulos pasarán a independientes.')) return;
    const afectados = mediosCache.filter((m) => m.franquicia_id === id);
    for (const m of afectados) {
      await dbPut('medios', { ...m, franquicia_id: null });
    }
    await dbDelete('franquicias', id);
    if (franquiciaFiltroId === id) franquiciaFiltroId = null;
    cerrarModalUI();
    await refrescarCaches();
    renderFranquicias();
    renderLista();
    renderInicio();
  });

  // Ficha
  document.getElementById('btn-volver-ficha').addEventListener('click', () => {
    if (window.history.length > 1) window.history.back();
    else cambiarVista(vistaAnteriorFicha || 'inicio', false, true);
  });
  document.getElementById('btn-ficha-editar').addEventListener('click', async () => {
    if (medioActualId) abrirModalMedio(await dbGet('medios', medioActualId));
  });
  document.getElementById('btn-ficha-eliminar').addEventListener('click', async () => {
    if (!medioActualId || !confirm('¿Eliminar este registro, sus capítulos y su historial?')) return;
    const id = medioActualId;
    await dbDeleteByMedioId('capitulos_detalle', id);
    await dbDeleteByMedioId('historial_progreso', id);
    await dbDelete('medios', id);
    medioActualId = null;
    await refrescarCaches();
    cambiarVista('lista', true, false);
  });
  document.getElementById('ficha-estado-select').addEventListener('change', async (e) => {
    if (!medioActualId) return;
    const m = await dbGet('medios', medioActualId);
    if (!m) return;
    m.estado = e.target.value;
    m.actualizado_en = Date.now();
    await dbPut('medios', m);
    await registrarHistorial(m.id, `Cambió estado a ${LABELS_ESTADO[m.estado] || m.estado}`);
    await refrescarCaches();
    await renderizarHistorial(m.id);
  });

  // Capítulos
  document.getElementById('filtro-caps-visto').addEventListener('change', () => {
    if (medioActualId) renderizarCapitulos(medioActualId);
  });
  document.getElementById('btn-nuevo-capitulo').addEventListener('click', () => abrirModalCapitulo());
  document.getElementById('btn-cerrar-cap').addEventListener('click', () => cerrarModalUI());
  document.getElementById('cap-imagen-file').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (file) document.getElementById('cap-imagen').value = await comprimirImagen(file, 480, 0.72);
  });

  document.getElementById('form-capitulo').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!medioActualId) return;
    const tempRaw = Number(document.getElementById('cap-temp').value);
    const temp = Number.isFinite(tempRaw) && tempRaw >= 0 ? tempRaw : 1;
    const cap = {
      id: document.getElementById('cap-id').value || uid(),
      medio_id: medioActualId,
      temporada: temp,
      numero: Number(document.getElementById('cap-num').value) || 1,
      nombre: document.getElementById('cap-nombre').value.trim(),
      fecha: document.getElementById('cap-fecha').value,
      visto: document.getElementById('cap-visto').checked,
      imagen: sanitizeUrl(document.getElementById('cap-imagen').value),
      notas: document.getElementById('cap-notas').value.trim()
    };
    await dbPut('capitulos_detalle', cap);
    cerrarModalUI();
    await sincronizarProgresoDesdeCapitulos(medioActualId, temp);
    await abrirFicha(medioActualId, false);
  });

  document.getElementById('btn-eliminar-cap').addEventListener('click', async () => {
    const id = document.getElementById('cap-id').value;
    if (!id || !medioActualId) return;
    const cap = await dbGet('capitulos_detalle', id);
    const medio = await dbGet('medios', medioActualId);
    if (cap && medio) {
      const temp = Number.isFinite(Number(cap.temporada)) ? Number(cap.temporada) : 1;
      const elimMap = { ...(medio.eliminados_caps || {}) };
      const lista = new Set((elimMap[temp] || []).map(Number));
      lista.add(Number(cap.numero));
      elimMap[temp] = Array.from(lista);
      medio.eliminados_caps = elimMap;
      await dbPut('medios', medio);
    }
    await dbDelete('capitulos_detalle', id);
    cerrarModalUI();
    await sincronizarProgresoDesdeCapitulos(medioActualId, cap?.temporada ?? null);
    await abrirFicha(medioActualId, false);
  });

  const marcarTodos = async (visto) => {
    if (!medioActualId) return;
    const caps = (await dbGetAll('capitulos_detalle')).filter((c) => {
      if (c.medio_id !== medioActualId) return false;
      const t = Number.isFinite(Number(c.temporada)) ? Number(c.temporada) : 1;
      return temporadaFiltroFicha === null || t === temporadaFiltroFicha;
    });
    for (const c of caps) {
      c.visto = visto;
      await dbPut('capitulos_detalle', c);
    }
    const alcance = temporadaFiltroFicha === null ? 'todos los capítulos' : `la temporada T${temporadaFiltroFicha}`;
    await registrarHistorial(medioActualId, visto ? `Marcó ${alcance} como vistos` : `Marcó ${alcance} como no vistos`);
    await sincronizarProgresoDesdeCapitulos(medioActualId, temporadaFiltroFicha);
    await abrirFicha(medioActualId, false);
  };
  document.getElementById('btn-caps-todos-vistos').addEventListener('click', () => marcarTodos(true));
  document.getElementById('btn-caps-todos-no-vistos').addEventListener('click', () => marcarTodos(false));

  // Lista y filtros
  ['buscador', 'filtro-tipo', 'filtro-estado', 'orden-lista'].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', renderLista);
    document.getElementById(id)?.addEventListener('change', renderLista);
  });
  document.getElementById('btn-modo-vista').addEventListener('click', (e) => {
    modoLista = modoLista === 'posters' ? 'compacta' : 'posters';
    e.target.textContent = modoLista === 'posters' ? 'Vista: Pósters' : 'Vista: Compacta';
    renderLista();
  });

  // Ajustes
  document.getElementById('btn-guardar-ajustes').addEventListener('click', () => {
    const inputTitulo = document.getElementById('cfg-titulo-app').value.trim();
    cfg.tituloApp = inputTitulo || defaultCfg.tituloApp;
    cfg.tema = document.getElementById('cfg-tema').value;
    cfg.acento = document.getElementById('cfg-acento').value;
    localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
    aplicarCfgUI();
  });
  ['cfg-mostrar-tipo', 'cfg-mostrar-estado'].forEach((id) => {
    document.getElementById(id).addEventListener('change', () => {
      cfg.mostrarTipo = document.getElementById('cfg-mostrar-tipo').checked;
      cfg.mostrarEstado = document.getElementById('cfg-mostrar-estado').checked;
      localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
      aplicarCfgUI();
    });
  });

  // Respaldos
  document.getElementById('btn-exportar').addEventListener('click', async () => {
    const payload = {
      cfg,
      medios: await dbGetAll('medios'),
      franquicias: await dbGetAll('franquicias'),
      capitulos_detalle: await dbGetAll('capitulos_detalle'),
      historial_progreso: await dbGetAll('historial_progreso')
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `catalogo-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  document.getElementById('input-importar').addEventListener('change', async (e) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data || typeof data !== 'object' || (!Array.isArray(data.medios) && !Array.isArray(data.franquicias))) {
        throw new Error('Formato inválido');
      }
      for (const f of data.franquicias || []) {
        if (f?.id) await dbPut('franquicias', { ...f, portada: sanitizeUrl(f.portada) });
      }
      for (const m of data.medios || []) {
        if (m?.id) await dbPut('medios', { ...m, portada: sanitizeUrl(m.portada) });
      }
      for (const c of data.capitulos_detalle || []) {
        if (c?.id) await dbPut('capitulos_detalle', { ...c, imagen: sanitizeUrl(c.imagen || '') });
      }
      for (const h of data.historial_progreso || []) {
        if (h?.id) await dbPut('historial_progreso', h);
      }
      if (data.cfg && typeof data.cfg === 'object') {
        cfg = { ...defaultCfg, ...data.cfg };
        localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
        aplicarCfgUI();
      }
      await refrescarCaches();
      renderInicio();
      renderLista();
      renderFranquicias();
      alert('Respaldo importado correctamente.');
    } catch {
      alert('El archivo .json está dañado o no tiene un formato válido.');
    } finally {
      input.value = '';
    }
  });

  // Ruleta
  document.getElementById('btn-ruleta').addEventListener('click', () => {
    prepararRuleta();
    abrirModal('modal-ruleta');
  });
  document.getElementById('btn-cerrar-ruleta').addEventListener('click', () => cerrarModalUI());
  ['ruleta-estado', 'ruleta-tipo'].forEach((id) => document.getElementById(id).addEventListener('change', prepararRuleta));
  document.getElementById('btn-girar-ruleta').addEventListener('click', () => {
    if (!ruletaCandidatos.length) return;
    const extra = Math.PI * 8 + Math.random() * Math.PI * 2;
    const inicio = ruletaAngulo;
    const fin = inicio + extra;
    const t0 = performance.now();
    const dur = 2200;
    const anim = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      const ease = 1 - Math.pow(1 - p, 3);
      ruletaAngulo = inicio + (fin - inicio) * ease;
      dibujarRuleta();
      if (p < 1) requestAnimationFrame(anim);
      else {
        const step = (Math.PI * 2) / ruletaCandidatos.length;
        const puntero = (Math.PI * 1.5 - ruletaAngulo) % (Math.PI * 2);
        const normal = (puntero + Math.PI * 2) % (Math.PI * 2);
        const ganador = ruletaCandidatos[Math.floor(normal / step) % ruletaCandidatos.length];
        document.getElementById('ruleta-resultado').textContent = `Elegido: ${ganador.titulo}`;
        const btnAbrir = document.getElementById('btn-ruleta-abrir');
        btnAbrir.hidden = false;
        btnAbrir.onclick = () => {
          const ganadorId = ganador.id;
          ocultarModalesDOM();
          pushModalEnHistorial = false;
          medioActualId = ganadorId;
          history.replaceState(
            { vista: 'ficha', medioId: ganadorId, franquiciaFiltroId: null, modal: false },
            '',
            `#ficha-${ganadorId}`
          );
          abrirFicha(ganadorId, false);
        };
      }
    };
    requestAnimationFrame(anim);
  });
}

(async function init() {
  cargarCfg();
  await refrescarCaches();
  wireEventos();

  const h = (window.location.hash || '#inicio').replace('#', '');
  if (h.startsWith('ficha-')) {
    await abrirFicha(h.replace('ficha-', ''), false);
  } else if (['inicio', 'lista', 'franquicias', 'ajustes'].includes(h)) {
    cambiarVista(h, false);
  } else {
    renderInicio();
  }
})();
