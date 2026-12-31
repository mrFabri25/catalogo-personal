const CFG_KEY = 'catalogo_cfg_v1';
const defaultCfg = {
  tituloApp: 'Netbrix',
  nombre: '',
  tema: 'cine',
  acento: 'estilo',
  version: 2,
  mostrarTipo: true,
  mostrarEstado: true
};

let cfg = { ...defaultCfg };
let mediosCache = [];
let franquiciasCache = [];
let vistaAnterior = 'inicio';
let medioActualId = null;
let modoLista = 'posters';
let ruletaAngulo = 0;
let ruletaCandidatos = [];
let capsCache = [];
const EPISODICOS = ['serie', 'anime', 'documental', 'otro'];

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

function uid() {
  return crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + '-' + Math.random().toString(16).slice(2);
}

function migrarCfg(g) {
  const c = { ...defaultCfg, ...g };
  if (!g.version) {
    if (/^mi cat[aá]logo( audiovisual)?$/i.test(c.tituloApp)) c.tituloApp = 'Netbrix';
    if (c.tema === 'aurora') c.tema = 'cine';
    if (c.acento === 'coral') c.acento = 'estilo';
    c.version = 2;
  }
  return c;
}

function saludar() {
  const h = new Date().getHours();
  const hora = h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
  document.getElementById('saludo').textContent = `${hora}${cfg.nombre ? ', ' + cfg.nombre : ''}. ¿Qué vemos hoy?`;
}

function cargarCfg() {
  try {
    cfg = migrarCfg(JSON.parse(localStorage.getItem(CFG_KEY) || '{}'));
  } catch {
    cfg = { ...defaultCfg };
  }
  aplicarCfgUI();
}

function aplicarCfgUI() {
  document.body.dataset.tema = cfg.tema;
  document.body.dataset.acento = cfg.acento;
  document.title = cfg.tituloApp || 'Netbrix';
  document.getElementById('app-logo').textContent = cfg.tituloApp || 'Netbrix';
  saludar();

  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  const setChk = (id, v) => { const el = document.getElementById(id); if (el) el.checked = !!v; };
  setVal('cfg-titulo-app', cfg.tituloApp);
  setVal('cfg-nombre', cfg.nombre);
  setVal('cfg-tema', cfg.tema);
  setVal('cfg-acento', cfg.acento);
  setChk('cfg-mostrar-tipo', cfg.mostrarTipo);
  setChk('cfg-mostrar-estado', cfg.mostrarEstado);

  const fTipo = document.getElementById('filtro-tipo');
  const fEstado = document.getElementById('filtro-estado');
  if (fTipo) fTipo.hidden = !cfg.mostrarTipo;
  if (fEstado) fEstado.hidden = !cfg.mostrarEstado;
}

function escapeHtml(s = '') {
  return String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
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
  [mediosCache, franquiciasCache, capsCache] = await Promise.all([
    dbGetAll('medios'),
    dbGetAll('franquicias'),
    dbGetAll('capitulos_detalle')
  ]);
}

function cambiarVista(nombre, guardarAnterior = true, apilar = true) {
  if (apilar && history.state?.v !== nombre) history.pushState({ v: nombre }, '');
  const actual = document.querySelector('.vista:not([hidden])');
  if (guardarAnterior && actual && actual.id.replace('vista-', '') !== nombre) {
    vistaAnterior = actual.id.replace('vista-', '');
  }
  document.querySelectorAll('.vista').forEach(v => v.hidden = true);
  const destino = document.getElementById(`vista-${nombre}`);
  if (destino) destino.hidden = false;

  document.querySelectorAll('header nav button, .bottom-nav button').forEach(btn => {
    btn.classList.toggle('activo', btn.dataset.vista === nombre);
  });

  if (nombre === 'inicio') renderInicio();
  if (nombre === 'lista') renderLista();
  if (nombre === 'franquicias') renderFranquicias();
  pintarChips();
}

function crearTarjetaMedio(m) {
  const card = document.createElement('article');
  card.className = 'card-medio';
  card.dataset.id = m.id;
  const fr = franquiciasCache.find(f => f.id === m.franquicia_id);
  card.innerHTML = `
    <div class="card-poster">
      ${m.portada ? `<img src="${escapeHtml(m.portada)}" alt="${escapeHtml(m.titulo)}" loading="lazy">` : `<div class="poster-vacio">${escapeHtml(m.titulo.slice(0, 2).toUpperCase())}</div>`}
    </div>
    <div class="card-body">
      <span class="badge">${LABELS_TIPO[m.tipo] || m.tipo}</span>
      <h3>${escapeHtml(m.titulo)}</h3>
      <small>${fr ? escapeHtml(fr.nombre) : 'Sin franquicia'} · ${LABELS_ESTADO[m.estado] || m.estado}</small>
    </div>
  `;
  const caps = capsCache.filter(c => c.medio_id === m.id);
  const pct = m.tipo === 'videojuego' ? (m.pct_general || 0)
    : caps.length ? Math.round(caps.filter(c => c.visto).length * 100 / caps.length) : null;
  if (pct !== null) card.querySelector('.card-poster').insertAdjacentHTML('beforeend', `<i class="card-progreso" style="--p:${Number(pct) || 0}%"></i>`);
  if (m.estado === 'en_curso' && (m.tipo === 'manga' || caps.some(c => !c.visto))) {
    const b = document.createElement('button');
    b.className = 'card-mas';
    b.textContent = '+1';
    b.title = 'Marcar el siguiente capítulo';
    b.addEventListener('click', e => { e.stopPropagation(); avanzar(m.id); });
    card.appendChild(b);
  }
  card.tabIndex = 0;
  card.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target === card) abrirFicha(m.id); });
  card.addEventListener('click', () => abrirFicha(m.id));
  return card;
}

function renderInicio() {
  const enCurso = mediosCache.filter(m => m.estado === 'en_curso');
  const pendientes = mediosCache.filter(m => m.estado === 'pendiente');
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

  const fondo = document.getElementById('hero');
  fondo.style.setProperty('--fondo', heroDestacado?.portada ? `url("${encodeURI(heroDestacado.portada)}")` : 'none');

  const fillCarrusel = (id, items) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = '';
    if (!items.length) {
      el.innerHTML = '<p class="vacio-msg">Nada por aquí todavía.</p>';
      return;
    }
    items.slice(0, 10).forEach(m => el.appendChild(crearTarjetaMedio(m)));
  };

  fillCarrusel('carrusel-en-curso', enCurso);
  fillCarrusel('carrusel-pendientes', pendientes);

  const cFr = document.getElementById('carrusel-franquicias-home');
  if (cFr) {
    cFr.innerHTML = '';
    if (!franquiciasCache.length) {
      cFr.innerHTML = '<p class="vacio-msg">Crea una franquicia para agrupar tus sagas.</p>';
    } else {
      franquiciasCache.slice(0, 8).forEach(fr => {
        const card = document.createElement('article');
        card.className = 'card-medio card-franquicia';
        card.innerHTML = `
          <div class="card-poster">
            ${fr.portada ? `<img src="${escapeHtml(fr.portada)}" alt="${escapeHtml(fr.nombre)}" loading="lazy">` : `<div class="poster-vacio">${escapeHtml(fr.nombre.slice(0, 2).toUpperCase())}</div>`}
          </div>
          <div class="card-body">
            <span class="badge">Franquicia</span>
            <h3>${escapeHtml(fr.nombre)}</h3>
          </div>
        `;
        card.addEventListener('click', () => {
          verFranquicia(fr);
        });
        cFr.appendChild(card);
      });
    }
  }
}

function renderLista() {
  const cont = document.getElementById('contenedor-lista');
  if (!cont) return;
  const q = (document.getElementById('buscador')?.value || '').trim().toLowerCase();
  const tipo = document.getElementById('filtro-tipo')?.value || '';
  const estado = document.getElementById('filtro-estado')?.value || '';
  const orden = document.getElementById('orden-lista')?.value || 'reciente';

  let lista = mediosCache.filter(m => {
    const fr = franquiciasCache.find(f => f.id === m.franquicia_id);
    const matchQ = !q ||
      m.titulo.toLowerCase().includes(q) ||
      (m.sinopsis || '').toLowerCase().includes(q) ||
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
  lista.forEach(m => cont.appendChild(crearTarjetaMedio(m)));
}

function renderFranquicias() {
  const cont = document.getElementById('lista-franquicias');
  if (!cont) return;
  cont.innerHTML = '';
  if (!franquiciasCache.length) {
    cont.innerHTML = '<p class="vacio-msg">Aún no tienes franquicias creadas.</p>';
    return;
  }
  franquiciasCache.forEach(fr => {
    const hijos = mediosCache.filter(m => m.franquicia_id === fr.id);
    const card = document.createElement('article');
    card.className = 'card-medio card-franquicia';
    card.innerHTML = `
      <div class="card-poster">
        ${fr.portada ? `<img src="${escapeHtml(fr.portada)}" alt="${escapeHtml(fr.nombre)}" loading="lazy">` : `<div class="poster-vacio">${escapeHtml(fr.nombre.slice(0, 2).toUpperCase())}</div>`}
      </div>
      <div class="card-body">
        <span class="badge">${hijos.length} título(s)</span>
        <h3>${escapeHtml(fr.nombre)}</h3>
        <small>${escapeHtml(fr.descripcion || 'Sin descripción')}</small>
      </div>
    `;
    const editar = document.createElement('button');
    editar.className = 'btn-sec';
    editar.textContent = 'Editar';
    editar.addEventListener('click', e => { e.stopPropagation(); abrirModalFranquicia(fr); });
    card.querySelector('.card-body').appendChild(editar);
    card.addEventListener('click', () => verFranquicia(fr));
    cont.appendChild(card);
  });
}

function verFranquicia(fr) {
  document.getElementById('filtro-tipo').value = '';
  document.getElementById('filtro-estado').value = '';
  document.getElementById('buscador').value = fr.nombre;
  cambiarVista('lista');
}

function aviso(texto, deshacer) {
  document.querySelector('.aviso')?.remove();
  const el = document.createElement('div');
  el.className = 'aviso';
  el.setAttribute('role', 'status');
  el.textContent = texto;
  if (deshacer) {
    const b = document.createElement('button');
    b.textContent = 'Deshacer';
    b.onclick = async () => { el.remove(); await deshacer(); };
    el.appendChild(b);
  }
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 5000);
}

async function repintar(id) {
  await refrescarCaches();
  const vista = document.querySelector('.vista:not([hidden])')?.id;
  if (vista === 'vista-ficha') await abrirFicha(id);
  else if (vista === 'vista-lista') renderLista();
  else renderInicio();
}

async function avanzar(id) {
  const m = await dbGet('medios', id);
  const antes = { ...m };
  let cap = null;
  if (m.tipo === 'manga') {
    m.capitulo_actual = (m.capitulo_actual || 0) + 1;
  } else {
    cap = (await dbGetAll('capitulos_detalle'))
      .filter(c => c.medio_id === id && !c.visto)
      .sort((a, b) => (a.temporada - b.temporada) || (a.numero - b.numero))[0];
    if (!cap) return aviso('No quedan capítulos pendientes');
    await dbPut('capitulos_detalle', { ...cap, visto: true });
    m.temporada_actual = cap.temporada;
    m.episodio_actual = cap.numero;
  }
  m.actualizado_en = Date.now();
  await dbPut('medios', m);
  const texto = cap ? `Vio S${cap.temporada} #${cap.numero}` : `Leyó el capítulo ${m.capitulo_actual}`;
  await registrarHistorial(id, texto);
  await repintar(id);
  aviso(`${m.titulo}: ${texto}`, async () => {
    if (cap) await dbPut('capitulos_detalle', cap);
    await dbPut('medios', antes);
    await registrarHistorial(id, 'Deshizo el último avance');
    await repintar(id);
  });
}

function pintarChips() {
  ['filtro-tipo', 'filtro-estado', 'ficha-estado-select', 'f-tipo', 'f-estado', 'ruleta-estado'].forEach(id => {
    const sel = document.getElementById(id);
    let caja = document.getElementById('chips-' + id);
    if (!caja) {
      caja = document.createElement('div');
      caja.id = 'chips-' + id;
      caja.className = 'chips';
      sel.after(caja);
      sel.classList.add('oculto');
    }
    caja.hidden = sel.hidden;
    caja.replaceChildren(...[...sel.options].map(o => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = o.textContent;
      b.setAttribute('aria-pressed', o.value === sel.value);
      b.onclick = e => {
        e.preventDefault();
        sel.value = o.value;
        sel.dispatchEvent(new Event('change'));
        pintarChips();
      };
      return b;
    }));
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

async function abrirFicha(id) {
  const m = await dbGet('medios', id);
  if (!m) return;
  medioActualId = m.id;

  const fr = franquiciasCache.find(f => f.id === m.franquicia_id);
  document.getElementById('ficha-tipo').textContent = LABELS_TIPO[m.tipo] || m.tipo;
  document.getElementById('ficha-titulo').textContent = m.titulo;
  document.getElementById('ficha-franquicia-txt').textContent = `Franquicia / Saga: ${fr ? fr.nombre : 'Independiente'}`;
  document.getElementById('ficha-sinopsis').textContent = m.sinopsis || 'Sin sinopsis.';
  document.getElementById('ficha-estado-select').value = m.estado;

  const poster = document.getElementById('ficha-poster');
  poster.innerHTML = m.portada
    ? `<img src="${escapeHtml(m.portada)}" alt="${escapeHtml(m.titulo)}">`
    : `<div class="poster-vacio">${escapeHtml(m.titulo.slice(0, 2).toUpperCase())}</div>`;

  const metricas = document.getElementById('ficha-metricas');
  const chips = [];
  if (['serie', 'anime', 'documental', 'otro'].includes(m.tipo)) {
    chips.push(`Saga/Temp: ${m.temporada_actual || 1}`);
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
  metricas.innerHTML = chips.map(c => `<span class="chip">${escapeHtml(c)}</span>`).join('');

  const esEpisodico = ['serie', 'anime', 'documental', 'otro'].includes(m.tipo);
  document.getElementById('seccion-capitulos').hidden = !esEpisodico;

  document.getElementById('btn-siguiente').hidden = !(esEpisodico || m.tipo === 'manga');
  await renderizarCapitulos(m.id);
  await renderizarHistorial(m.id);
  pintarChips();
  cambiarVista('ficha');
}

async function renderizarCapitulos(medioId) {
  const todos = (await dbGetAll('capitulos_detalle')).filter(c => c.medio_id === medioId);
  todos.sort((a, b) => (a.temporada - b.temporada) || (a.numero - b.numero));

  const vistosCount = todos.filter(c => c.visto).length;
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

  const filtro = document.getElementById('filtro-caps-visto')?.value || 'todos';
  const filtrados = todos.filter(c => {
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

  filtrados.forEach(cap => {
    const item = document.createElement('div');
    item.className = `cap-card ${cap.visto ? 'visto' : ''}`;
    item.innerHTML = `
      <div class="cap-main">
        <input type="checkbox" ${cap.visto ? 'checked' : ''} aria-label="Marcar capítulo">
        <div>
          <strong>S${cap.temporada || 1} · #${cap.numero} — ${escapeHtml(cap.nombre)}</strong>
          ${cap.notas ? `<p>${escapeHtml(cap.notas)}</p>` : ''}
        </div>
      </div>
      <button type="button" class="btn-sec btn-editar-cap">Editar</button>
    `;
    item.querySelector('input[type="checkbox"]').addEventListener('change', async (e) => {
      cap.visto = e.target.checked;
      await dbPut('capitulos_detalle', cap);
      await sincronizar(medioId);
      await registrarHistorial(medioId, `${cap.visto ? 'Vio' : 'Desmarcó'} S${cap.temporada || 1} #${cap.numero}`);
      await renderizarCapitulos(medioId);
      await renderizarHistorial(medioId);
    });
    item.querySelector('.btn-editar-cap').addEventListener('click', () => abrirModalCapitulo(cap));
    cont.appendChild(item);
  });
}

async function sincronizar(medioId) {
  const ultimo = (await dbGetAll('capitulos_detalle'))
    .filter(c => c.medio_id === medioId && c.visto)
    .sort((a, b) => (b.temporada - a.temporada) || (b.numero - a.numero))[0];
  const m = await dbGet('medios', medioId);
  m.episodio_actual = ultimo?.numero || 0;
  if (ultimo) m.temporada_actual = ultimo.temporada;
  m.actualizado_en = Date.now();
  await dbPut('medios', m);
  await refrescarCaches();
  await abrirFicha(medioId);
}

async function renderizarHistorial(medioId) {
  const items = (await dbGetAll('historial_progreso'))
    .filter(h => h.medio_id === medioId)
    .sort((a, b) => b.fecha - a.fecha)
    .slice(0, 12);

  const ul = document.getElementById('ficha-historial');
  ul.innerHTML = items.length
    ? items.map(h => `<li><span>${escapeHtml(h.texto)}</span><small>${new Date(h.fecha).toLocaleString()}</small></li>`).join('')
    : '<li class="vacio-msg">Sin movimientos recientes.</li>';
}

async function cargarSelectFranquicias(selectedId = '') {
  const sel = document.getElementById('f-franquicia');
  if (!sel) return;
  sel.innerHTML = '<option value="">Ninguna / Independiente</option>';
  franquiciasCache.forEach(fr => {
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
  document.getElementById('modal-titulo').textContent = medio ? 'Editar registro' : 'Nuevo registro';
  document.getElementById('medio-id').value = medio?.id || '';
  document.getElementById('f-titulo').value = medio?.titulo || '';
  document.getElementById('f-tipo').value = medio?.tipo || 'serie';
  document.getElementById('f-estado').value = medio?.estado || 'pendiente';
  document.getElementById('f-portada').value = medio?.portada || '';
  document.getElementById('f-portada-file').value = '';
  document.getElementById('f-sinopsis').value = medio?.sinopsis || '';
  document.getElementById('f-temp-act').value = medio?.temporada_actual || 1;
  document.getElementById('f-ep-act').value = medio?.episodio_actual || 0;
  document.getElementById('f-ep-tot').value = medio?.episodios_totales || '';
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
  pintarChips();
  document.getElementById('modal-form').hidden = false;
}

async function generarCapitulosAutomaticos(medioId, temporada, totalEpisodios) {
  const temp = Math.max(1, Number(temporada) || 1);
  const total = Math.max(0, Number(totalEpisodios) || 0);
  if (!total) return;

  if (total > 150) {
    const ok = confirm(`Vas a generar hasta ${total} capítulos para la saga/temporada ${temp}. ¿Continuar?`);
    if (!ok) return;
  }

  const existentes = (await dbGetAll('capitulos_detalle'))
    .filter(c => c.medio_id === medioId && Number(c.temporada) === temp);
  const nums = new Set(existentes.map(c => Number(c.numero)));

  let creados = 0;
  for (let n = 1; n <= total; n++) {
    if (!nums.has(n)) {
      await dbPut('capitulos_detalle', {
        id: uid(),
        medio_id: medioId,
        temporada: temp,
        numero: n,
        nombre: `Episodio ${n}`,
        fecha: '',
        visto: false,
        notas: ''
      });
      creados++;
    }
  }
  if (creados > 0) {
    await registrarHistorial(medioId, `Generó ${creados} capítulo(s) en S${temp}`);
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
  document.getElementById('modal-franquicia').hidden = false;
}

function abrirModalCapitulo(cap = null) {
  document.getElementById('modal-cap-titulo').textContent = cap ? 'Editar capítulo' : 'Agregar capítulo';
  document.getElementById('cap-id').value = cap?.id || '';
  document.getElementById('cap-temp').value = cap?.temporada || 1;
  document.getElementById('cap-num').value = cap?.numero || 1;
  document.getElementById('cap-nombre').value = cap?.nombre || '';
  document.getElementById('cap-fecha').value = cap?.fecha || '';
  document.getElementById('cap-visto').checked = !!cap?.visto;
  document.getElementById('cap-notas').value = cap?.notas || '';
  document.getElementById('btn-eliminar-cap').hidden = !cap;
  document.getElementById('modal-capitulo').hidden = false;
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
  ruletaCandidatos = mediosCache.filter(m => (!estado || m.estado === estado) && (!tipo || m.tipo === tipo));
  document.getElementById('btn-ruleta-abrir').hidden = true;
  document.getElementById('ruleta-resultado').textContent = ruletaCandidatos.length
    ? `${ruletaCandidatos.length} opción(es) lista(s). Toca "Girar".`
    : 'No hay títulos con ese filtro.';
  dibujarRuleta();
}

function wireEventos() {
  const cerrar = () => document.querySelectorAll('.modal-backdrop').forEach(x => x.hidden = true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') cerrar(); });
  document.getElementById('modal-ruleta').addEventListener('click', e => { if (e.target === e.currentTarget) cerrar(); });
  document.getElementById('btn-siguiente').addEventListener('click', () => avanzar(medioActualId));
  history.replaceState({ v: 'inicio' }, '');
  window.addEventListener('popstate', e => {
    cerrar();
    let v = e.state?.v || 'inicio';
    if (v === 'ficha' && !medioActualId) v = 'lista';
    cambiarVista(v, false, false);
  });
  document.querySelectorAll('header nav button, .bottom-nav button').forEach(btn => {
    btn.addEventListener('click', () => cambiarVista(btn.dataset.vista));
  });

  document.getElementById('btn-nuevo').addEventListener('click', () => {
    abrirModalMedio();
  });

  document.getElementById('f-tipo').addEventListener('change', e => actualizarBloquesTipo(e.target.value));
  document.getElementById('btn-cerrar-modal').addEventListener('click', () => document.getElementById('modal-form').hidden = true);

  document.getElementById('f-portada-file').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (file) document.getElementById('f-portada').value = await comprimirImagen(file);
  });

  document.getElementById('form-medio').addEventListener('submit', async (e) => {
    e.preventDefault();
    const idExistente = document.getElementById('medio-id').value;
    const anterior = idExistente ? await dbGet('medios', idExistente) : null;
    const tipo = document.getElementById('f-tipo').value;
    const tempAct = Number(document.getElementById('f-temp-act').value) || 1;
    const epTot = Number(document.getElementById('f-ep-tot').value) || 0;

    const medio = {
      id: idExistente || uid(),
      titulo: document.getElementById('f-titulo').value.trim(),
      tipo,
      estado: document.getElementById('f-estado').value,
      franquicia_id: document.getElementById('f-franquicia').value || null,
      portada: document.getElementById('f-portada').value.trim(),
      sinopsis: document.getElementById('f-sinopsis').value.trim(),
      temporada_actual: tempAct,
      episodio_actual: Number(document.getElementById('f-ep-act').value) || 0,
      episodios_totales: epTot,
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
    if (['serie', 'anime', 'documental', 'otro'].includes(tipo) && epTot > 0 && (epTot !== anterior?.episodios_totales || tempAct !== anterior?.temporada_actual)) {
      await generarCapitulosAutomaticos(medio.id, tempAct, epTot);
    }

    document.getElementById('modal-form').hidden = true;
    await refrescarCaches();
    renderInicio();
    renderLista();
    if (medioActualId === medio.id) await abrirFicha(medio.id);
  });

  // Franquicias
  document.getElementById('btn-nueva-franquicia').addEventListener('click', () => abrirModalFranquicia());
  document.getElementById('btn-cerrar-franquicia').addEventListener('click', () => document.getElementById('modal-franquicia').hidden = true);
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
      portada: document.getElementById('fr-portada').value.trim(),
      descripcion: document.getElementById('fr-descripcion').value.trim()
    });
    document.getElementById('modal-franquicia').hidden = true;
    await refrescarCaches();
    renderFranquicias();
    renderInicio();
  });

  document.getElementById('btn-eliminar-franquicia').addEventListener('click', async () => {
    const id = document.getElementById('fr-id').value;
    if (!id || !confirm('¿Eliminar esta franquicia?')) return;
    await dbDelete('franquicias', id);
    document.getElementById('modal-franquicia').hidden = true;
    await refrescarCaches();
    renderFranquicias();
  });

  // Ficha
  document.getElementById('btn-volver-ficha').addEventListener('click', () => cambiarVista(vistaAnterior, false));
  document.getElementById('btn-ficha-editar').addEventListener('click', async () => {
    if (medioActualId) abrirModalMedio(await dbGet('medios', medioActualId));
  });
  document.getElementById('btn-ficha-eliminar').addEventListener('click', async () => {
    if (!medioActualId || !confirm('¿Eliminar este registro?')) return;
    for (const s of ['capitulos_detalle', 'historial_progreso']) {
      for (const x of await dbGetAll(s)) if (x.medio_id === medioActualId) await dbDelete(s, x.id);
    }
    await dbDelete('medios', medioActualId);
    medioActualId = null;
    await refrescarCaches();
    cambiarVista('lista', false);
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
  document.getElementById('btn-cerrar-cap').addEventListener('click', () => document.getElementById('modal-capitulo').hidden = true);

  document.getElementById('form-capitulo').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!medioActualId) return;
    const cap = {
      id: document.getElementById('cap-id').value || uid(),
      medio_id: medioActualId,
      temporada: Number(document.getElementById('cap-temp').value) || 1,
      numero: Number(document.getElementById('cap-num').value) || 1,
      nombre: document.getElementById('cap-nombre').value.trim(),
      fecha: document.getElementById('cap-fecha').value,
      visto: document.getElementById('cap-visto').checked,
      notas: document.getElementById('cap-notas').value.trim()
    };
    await dbPut('capitulos_detalle', cap);
    document.getElementById('modal-capitulo').hidden = true;
    await refrescarCaches();
    await renderizarCapitulos(medioActualId);
  });

  document.getElementById('btn-eliminar-cap').addEventListener('click', async () => {
    const id = document.getElementById('cap-id').value;
    if (!id || !medioActualId) return;
    await dbDelete('capitulos_detalle', id);
    document.getElementById('modal-capitulo').hidden = true;
    await refrescarCaches();
    await renderizarCapitulos(medioActualId);
  });

  const marcarTodos = async (visto) => {
    if (!medioActualId) return;
    const caps = (await dbGetAll('capitulos_detalle')).filter(c => c.medio_id === medioActualId);
    for (const c of caps) {
      c.visto = visto;
      await dbPut('capitulos_detalle', c);
    }
    await sincronizar(medioActualId);
    await registrarHistorial(medioActualId, visto ? 'Marcó todos los capítulos como vistos' : 'Marcó todos los capítulos como no vistos');
    await renderizarCapitulos(medioActualId);
    await renderizarHistorial(medioActualId);
  };
  document.getElementById('btn-caps-todos-vistos').addEventListener('click', () => marcarTodos(true));
  document.getElementById('btn-caps-todos-no-vistos').addEventListener('click', () => marcarTodos(false));

  // Lista y filtros
  ['buscador', 'filtro-tipo', 'filtro-estado', 'orden-lista'].forEach(id => {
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
    cfg.tituloApp = document.getElementById('cfg-titulo-app').value.trim() || 'Netbrix';
    cfg.nombre = document.getElementById('cfg-nombre').value.trim();
    cfg.tema = document.getElementById('cfg-tema').value;
    cfg.acento = document.getElementById('cfg-acento').value;
    localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
    aplicarCfgUI();
    aviso('Ajustes guardados');
  });
  ['cfg-mostrar-tipo', 'cfg-mostrar-estado'].forEach(id => {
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
    const file = e.target.files?.[0];
    if (!file) return;
    let data;
    try { data = JSON.parse(await file.text()); }
    catch { e.target.value = ''; return aviso('Ese archivo no es un respaldo válido'); }
    for (const f of data.franquicias || []) await dbPut('franquicias', f);
    for (const m of data.medios || []) await dbPut('medios', m);
    for (const c of data.capitulos_detalle || []) await dbPut('capitulos_detalle', c);
    for (const h of data.historial_progreso || []) await dbPut('historial_progreso', h);
    if (data.cfg) {
      cfg = migrarCfg(data.cfg);
      localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
      aplicarCfgUI();
    }
    await refrescarCaches();
    renderInicio();
    e.target.value = '';
    aviso('Respaldo importado');
  });

  // Ruleta
  document.getElementById('btn-ruleta').addEventListener('click', () => {
    document.getElementById('modal-ruleta').hidden = false;
    prepararRuleta();
    pintarChips();
  });
  document.getElementById('btn-cerrar-ruleta').addEventListener('click', () => document.getElementById('modal-ruleta').hidden = true);
  ['ruleta-estado', 'ruleta-tipo'].forEach(id => document.getElementById(id).addEventListener('change', prepararRuleta));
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
          document.getElementById('modal-ruleta').hidden = true;
          abrirFicha(ganador.id);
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
  renderInicio();
  pintarChips();
})();
