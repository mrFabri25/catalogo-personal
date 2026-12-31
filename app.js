const CFG_KEY = "catalogo_cfg_v3";

const RULETA_COLORES = [
  "#ff3366", "#7c3aed", "#06b6d4", "#10b981",
  "#f59e0b", "#ec4899", "#3b82f6", "#84cc16"
];

const estadoApp = {
  vistaActual: "inicio",
  vistaAnterior: "inicio",
  fichaId: null,
  modoTabla: false,
  ruletaCandidatoId: null,
  medios: [],
  detalles: { episodico: {}, manga: {}, videojuego: {}, pelicula: {} },
  franquicias: [],
  capitulos: [],
  historial: [],
  cfg: { tituloApp: "Mi Catálogo", tema: "aurora", acento: "coral", mostrarTipo: true, mostrarEstado: true }
};

let ruletaAngulo = 0;
let ruletaGirando = false;
let ruletaPool = [];

const els = {
  appLogo: document.getElementById("app-logo"),
  vistas: {
    inicio: document.getElementById("vista-inicio"),
    lista: document.getElementById("vista-lista"),
    franquicias: document.getElementById("vista-franquicias"),
    ficha: document.getElementById("vista-ficha"),
    ajustes: document.getElementById("vista-ajustes")
  },
  heroTipo: document.getElementById("hero-tipo"),
  heroTitulo: document.getElementById("hero-titulo"),
  heroSinopsis: document.getElementById("hero-sinopsis"),
  heroBtns: document.getElementById("hero-btns"),
  btnHeroVer: document.getElementById("btn-hero-ver"),
  carruselEnCurso: document.getElementById("carrusel-en-curso"),
  carruselPendientes: document.getElementById("carrusel-pendientes"),
  carruselFranquiciasHome: document.getElementById("carrusel-franquicias-home"),
  contenedorLista: document.getElementById("contenedor-lista"),
  btnModoVista: document.getElementById("btn-modo-vista"),
  ordenLista: document.getElementById("orden-lista"),
  buscador: document.getElementById("buscador"),
  filtroTipo: document.getElementById("filtro-tipo"),
  filtroEstado: document.getElementById("filtro-estado"),
  listaFranquicias: document.getElementById("lista-franquicias"),
  btnNuevaFranquicia: document.getElementById("btn-nueva-franquicia"),
  btnVolverFicha: document.getElementById("btn-volver-ficha"),
  btnFichaEditar: document.getElementById("btn-ficha-editar"),
  btnFichaEliminar: document.getElementById("btn-ficha-eliminar"),
  fichaPoster: document.getElementById("ficha-poster"),
  fichaTipo: document.getElementById("ficha-tipo"),
  fichaTitulo: document.getElementById("ficha-titulo"),
  fichaSinopsis: document.getElementById("ficha-sinopsis"),
  fichaEstadoSelect: document.getElementById("ficha-estado-select"),
  fichaProgresoTexto: document.getElementById("ficha-progreso-texto"),
  fichaCapitulosResumen: document.getElementById("ficha-capitulos-resumen"),
  barraProgresoWrap: document.getElementById("barra-progreso-wrap"),
  barraProgresoFill: document.getElementById("barra-progreso-fill"),
  fichaExtraBtn: document.getElementById("ficha-extra-btn"),
  fichaMetricas: document.getElementById("ficha-metricas"),
  filtroCapsVisto: document.getElementById("filtro-caps-visto"),
  btnNuevoCapitulo: document.getElementById("btn-nuevo-capitulo"),
  listaCapitulos: document.getElementById("lista-capitulos"),
  fichaHistorial: document.getElementById("ficha-historial"),
  cfgTituloApp: document.getElementById("cfg-titulo-app"),
  cfgTema: document.getElementById("cfg-tema"),
  cfgAcento: document.getElementById("cfg-acento"),
  cfgMostrarTipo: document.getElementById("cfg-mostrar-tipo"),
  cfgMostrarEstado: document.getElementById("cfg-mostrar-estado"),
  btnGuardarAjustes: document.getElementById("btn-guardar-ajustes"),
  btnExportar: document.getElementById("btn-exportar"),
  inputImportar: document.getElementById("input-importar"),
  modal: document.getElementById("modal-form"),
  modalTitulo: document.getElementById("modal-titulo"),
  form: document.getElementById("form-medio"),
  btnNuevo: document.getElementById("btn-nuevo"),
  btnCerrarModal: document.getElementById("btn-cerrar-modal"),
  fId: document.getElementById("medio-id"),
  fTitulo: document.getElementById("f-titulo"),
  fTipo: document.getElementById("f-tipo"),
  fEstado: document.getElementById("f-estado"),
  fPortadaFile: document.getElementById("f-portada-file"),
  fPortada: document.getElementById("f-portada"),
  fSinopsis: document.getElementById("f-sinopsis"),
  bloqueEpisodico: document.getElementById("bloque-episodico"),
  bloqueManga: document.getElementById("bloque-manga"),
  bloqueVideojuego: document.getElementById("bloque-videojuego"),
  bloquePelicula: document.getElementById("bloque-pelicula"),
  modalFr: document.getElementById("modal-franquicia"),
  modalFrTitulo: document.getElementById("modal-franquicia-titulo"),
  formFr: document.getElementById("form-franquicia"),
  btnCerrarFr: document.getElementById("btn-cerrar-franquicia"),
  btnEliminarFr: document.getElementById("btn-eliminar-franquicia"),
  frId: document.getElementById("fr-id"),
  frNombre: document.getElementById("fr-nombre"),
  frPortadaFile: document.getElementById("fr-portada-file"),
  frPortada: document.getElementById("fr-portada"),
  frDesc: document.getElementById("fr-descripcion"),
  modalCap: document.getElementById("modal-capitulo"),
  modalCapTitulo: document.getElementById("modal-cap-titulo"),
  formCap: document.getElementById("form-capitulo"),
  btnCerrarCap: document.getElementById("btn-cerrar-cap"),
  btnEliminarCap: document.getElementById("btn-eliminar-cap"),
  capId: document.getElementById("cap-id"),
  capTemp: document.getElementById("cap-temp"),
  capNum: document.getElementById("cap-num"),
  capNombre: document.getElementById("cap-nombre"),
  capFecha: document.getElementById("cap-fecha"),
  capVisto: document.getElementById("cap-visto"),
  capNotas: document.getElementById("cap-notas"),
  btnRuleta: document.getElementById("btn-ruleta"),
  modalRuleta: document.getElementById("modal-ruleta"),
  btnCerrarRuleta: document.getElementById("btn-cerrar-ruleta"),
  ruletaEstado: document.getElementById("ruleta-estado"),
  ruletaTipo: document.getElementById("ruleta-tipo"),
  btnGirarRuleta: document.getElementById("btn-girar-ruleta"),
  ruletaResultado: document.getElementById("ruleta-resultado"),
  btnRuletaAbrir: document.getElementById("btn-ruleta-abrir"),
  canvasRuleta: document.getElementById("canvas-ruleta")
};

const ctxRuleta = els.canvasRuleta ? els.canvasRuleta.getContext("2d") : null;
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function cargarConfiguracion() {
  try {
    const raw = localStorage.getItem(CFG_KEY);
    if (raw) estadoApp.cfg = { ...estadoApp.cfg, ...JSON.parse(raw) };
  } catch (_) {}
  aplicarConfiguracion();
}

function aplicarConfiguracion() {
  const { tituloApp, tema, acento, mostrarTipo, mostrarEstado } = estadoApp.cfg;
  const tituloLimpio = (tituloApp || "Mi Catálogo").trim() || "Mi Catálogo";
  document.body.dataset.tema = tema;
  document.body.dataset.acento = acento;
  document.title = tituloLimpio;

  const partes = tituloLimpio.split(/\s+/);
  if (partes.length === 1) {
    els.appLogo.innerHTML = `<span>${esc(partes[0])}</span>`;
  } else {
    const primera = partes.shift();
    els.appLogo.innerHTML = `${esc(primera)} <span>${esc(partes.join(" "))}</span>`;
  }

  els.cfgTituloApp.value = tituloLimpio;
  els.cfgTema.value = tema;
  els.cfgAcento.value = acento;
  els.cfgMostrarTipo.checked = mostrarTipo;
  els.cfgMostrarEstado.checked = mostrarEstado;
  els.filtroTipo.hidden = !mostrarTipo;
  els.filtroEstado.hidden = !mostrarEstado;
}

function cambiarVista(nombre, guardarAnterior = true) {
  if (guardarAnterior && estadoApp.vistaActual !== nombre && nombre !== "ficha") estadoApp.vistaAnterior = estadoApp.vistaActual;
  estadoApp.vistaActual = nombre;
  Object.entries(els.vistas).forEach(([k, sec]) => { sec.hidden = k !== nombre; });
  const navClave = nombre === "ficha" ? estadoApp.vistaAnterior : nombre;
  document.querySelectorAll(".desktop-nav button, .bottom-nav button").forEach((b) => b.classList.toggle("activo", b.dataset.vista === navClave));
  if (nombre === "ficha" && estadoApp.fichaId) renderizarFicha(estadoApp.fichaId);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function cargarDatos() {
  const [medios, ep, manga, juego, peli, franquicias, historial] = await Promise.all([
    obtenerTodos("medios"),
    obtenerTodos("detalle_episodico"),
    obtenerTodos("detalle_manga"),
    obtenerTodos("detalle_videojuego"),
    obtenerTodos("detalle_pelicula"),
    obtenerTodos("franquicias"),
    obtenerTodos("historial_progreso")
  ]);
  let caps = [];
  try { caps = await obtenerTodos("capitulos_detalle"); } catch (_) {}

  estadoApp.medios = medios.sort((a, b) => new Date(b.actualizado_en || 0) - new Date(a.actualizado_en || 0));
  estadoApp.detalles.episodico = Object.fromEntries(ep.map((x) => [x.medio_id, x]));
  estadoApp.detalles.manga = Object.fromEntries(manga.map((x) => [x.medio_id, x]));
  estadoApp.detalles.videojuego = Object.fromEntries(juego.map((x) => [x.medio_id, x]));
  estadoApp.detalles.pelicula = Object.fromEntries(peli.map((x) => [x.medio_id, x]));
  estadoApp.franquicias = franquicias;
  estadoApp.capitulos = caps;
  estadoApp.historial = historial.sort((a, b) => new Date(b.registrado_en || 0) - new Date(a.registrado_en || 0));

  renderizarInicio();
  renderizarLista();
  renderizarFranquicias();
  if (estadoApp.vistaActual === "ficha" && estadoApp.fichaId) renderizarFicha(estadoApp.fichaId);
}

function obtenerTextoProgreso(medio) {
  if (["serie", "anime", "documental", "otro"].includes(medio.tipo_medio)) {
    const d = estadoApp.detalles.episodico[medio.id] || {};
    return `T${d.temporada_actual || 1} · Ep ${d.episodio_actual || 0}${d.episodios_totales ? ` / ${d.episodios_totales}` : ""}`;
  }
  if (medio.tipo_medio === "manga") {
    const d = estadoApp.detalles.manga[medio.id] || {};
    return `Tomo ${d.tomo_actual || 0} · Cap ${d.capitulo_actual || 0}`;
  }
  if (medio.tipo_medio === "videojuego") {
    const d = estadoApp.detalles.videojuego[medio.id] || {};
    return `${d.porcentaje_historia || 0}% hist · ${d.logros_obtenidos || 0}/${d.logros_totales || 0} logros`;
  }
  return medio.estado.replace("_", " ");
}

async function registrarHistorial(medioId, evento, ant, nuevo) {
  await guardarRegistro("historial_progreso", {
    id: generarId(),
    medio_id: medioId,
    evento,
    valor_anterior: ant,
    valor_nuevo: nuevo,
    registrado_en: new Date().toISOString()
  });
}

async function avanzarBloqueSecundario(medio) {
  if (medio.tipo_medio === "manga") {
    const d = estadoApp.detalles.manga[medio.id] || { medio_id: medio.id, tomo_actual: 0, capitulo_actual: 0 };
    const ant = d.tomo_actual || 0;
    d.tomo_actual = ant + 1;
    await guardarRegistro("detalle_manga", d);
    await registrarHistorial(medio.id, "Tomo siguiente", ant, d.tomo_actual);
  } else {
    const d = estadoApp.detalles.episodico[medio.id] || { medio_id: medio.id, temporada_actual: 1, episodio_actual: 0 };
    const ant = d.temporada_actual || 1;
    d.temporada_actual = ant + 1;
    d.episodio_actual = 0;
    await guardarRegistro("detalle_episodico", d);
    await registrarHistorial(medio.id, "Temporada siguiente", `T${ant}`, `T${d.temporada_actual}`);
  }
  await guardarRegistro("medios", medio);
  await cargarDatos();
}

function crearTarjeta(medio) {
  const card = document.createElement("article");
  card.className = "card";
  const poster = document.createElement("div");
  poster.className = "card-poster";
  if (medio.portada) poster.style.backgroundImage = `url("${medio.portada}")`;
  else poster.textContent = medio.titulo;
  poster.onclick = () => { estadoApp.fichaId = medio.id; cambiarVista("ficha"); };

  const badge = document.createElement("span");
  badge.className = "card-tipo";
  badge.textContent = medio.tipo_medio;
  poster.appendChild(badge);

  const body = document.createElement("div");
  body.className = "card-body";
  body.innerHTML = `<div class="card-title">${esc(medio.titulo)}</div><div class="card-meta">${esc(medio.estado.replace("_", " "))} · ${esc(obtenerTextoProgreso(medio))}</div>`;
  body.querySelector(".card-title").onclick = () => { estadoApp.fichaId = medio.id; cambiarVista("ficha"); };

  card.append(poster, body);
  return card;
}

function pintarCarrusel(contenedor, lista, vacio) {
  contenedor.innerHTML = lista.length ? "" : `<p class="vacio">${esc(vacio)}</p>`;
  lista.forEach((m) => contenedor.appendChild(crearTarjeta(m)));
}

function renderizarInicio() {
  const enCurso = estadoApp.medios.filter((m) => m.estado === "en_curso");
  const pendientes = estadoApp.medios.filter((m) => m.estado === "pendiente");
  const dest = enCurso[0] || pendientes[0] || estadoApp.medios[0] || null;
  if (dest) {
    els.heroTipo.textContent = `${dest.tipo_medio} · ${dest.estado.replace("_", " ")}`;
    els.heroTitulo.textContent = dest.titulo;
    els.heroSinopsis.textContent = dest.sinopsis || obtenerTextoProgreso(dest);
    els.heroBtns.hidden = false;
    els.btnHeroVer.onclick = () => { estadoApp.fichaId = dest.id; cambiarVista("ficha"); };
  } else {
    els.heroTipo.textContent = "Qué ver hoy";
    els.heroTitulo.textContent = "Tu catálogo empieza aquí";
    els.heroSinopsis.textContent = 'Agrega tu primer título con "+ Nuevo".';
    els.heroBtns.hidden = true;
  }
  pintarCarrusel(els.carruselEnCurso, enCurso, "Nada en curso todavía.");
  pintarCarrusel(els.carruselPendientes, pendientes, "Sin pendientes por ahora.");
  renderizarFranquiciasEn(els.carruselFranquiciasHome, "Aún no has creado franquicias.");
}

function renderizarLista() {
  const texto = els.buscador.value.trim().toLowerCase();
  const tipo = estadoApp.cfg.mostrarTipo ? els.filtroTipo.value : "";
  const est = estadoApp.cfg.mostrarEstado ? els.filtroEstado.value : "";
  const lista = estadoApp.medios.filter((m) =>
    (!texto || m.titulo.toLowerCase().includes(texto) || (m.sinopsis || "").toLowerCase().includes(texto)) &&
    (!tipo || m.tipo_medio === tipo) && (!est || m.estado === est)
  );
  if (els.ordenLista.value === "titulo") lista.sort((a, b) => a.titulo.localeCompare(b.titulo));
  if (els.ordenLista.value === "estado") lista.sort((a, b) => a.estado.localeCompare(b.estado));
  els.contenedorLista.classList.toggle("modo-tabla", estadoApp.modoTabla);
  els.btnModoVista.textContent = estadoApp.modoTabla ? "Vista: Tabla" : "Vista: Pósters";
  pintarCarrusel(els.contenedorLista, lista, "No hay títulos con esos filtros.");
}

function renderizarFranquiciasEn(contenedor, msgVacio) {
  contenedor.innerHTML = estadoApp.franquicias.length ? "" : `<p class="vacio">${esc(msgVacio)}</p>`;
  estadoApp.franquicias.forEach((f) => {
    const card = document.createElement("article");
    card.className = "card";
    const poster = document.createElement("div");
    poster.className = "card-poster";
    if (f.portada) poster.style.backgroundImage = `url("${f.portada}")`;
    else poster.textContent = f.nombre;
    const body = document.createElement("div");
    body.className = "card-body";
    body.innerHTML = `<div class="card-title">${esc(f.nombre)}</div><div class="card-meta">${esc(f.descripcion || "Sin descripción.")}</div>`;
    const actions = document.createElement("div");
    actions.className = "card-actions";
    const btnEdit = document.createElement("button");
    btnEdit.className = "btn-sec";
    btnEdit.textContent = "Editar saga";
    btnEdit.onclick = () => abrirModalFranquicia(f);
    actions.appendChild(btnEdit);
    body.appendChild(actions);
    card.append(poster, body);
    contenedor.appendChild(card);
  });
}

function renderizarFranquicias() { renderizarFranquiciasEn(els.listaFranquicias, "Crea tu primera saga con '+ Nueva franquicia'."); }

function abrirModalFranquicia(fr = null) {
  els.formFr.reset();
  els.frId.value = fr ? fr.id : "";
  els.frNombre.value = fr ? fr.nombre : "";
  els.frPortada.value = fr ? (fr.portada || "") : "";
  els.frDesc.value = fr ? (fr.descripcion || "") : "";
  els.modalFrTitulo.textContent = fr ? "Editar franquicia" : "Nueva franquicia";
  els.btnEliminarFr.hidden = !fr;
  els.modalFr.hidden = false;
}

els.btnNuevaFranquicia?.addEventListener("click", () => abrirModalFranquicia(null));
els.btnCerrarFr?.addEventListener("click", () => (els.modalFr.hidden = true));
els.formFr?.addEventListener("submit", async (e) => {
  e.preventDefault();
  await guardarRegistro("franquicias", {
    id: els.frId.value || generarId(),
    nombre: els.frNombre.value.trim(),
    portada: els.frPortada.value.trim(),
    descripcion: els.frDesc.value.trim()
  });
  els.modalFr.hidden = true;
  await cargarDatos();
});
els.btnEliminarFr?.addEventListener("click", async () => {
  if (!els.frId.value || !confirm("¿Eliminar esta franquicia?")) return;
  await eliminarRegistro("franquicias", els.frId.value);
  els.modalFr.hidden = true;
  await cargarDatos();
});

function abrirModalCapitulo(cap = null) {
  els.formCap.reset();
  els.capId.value = cap ? cap.id : "";
  els.capTemp.value = cap ? (cap.temporada ?? 1) : 1;
  els.capNum.value = cap ? (cap.numero ?? 1) : 1;
  els.capNombre.value = cap ? (cap.nombre || "") : "";
  els.capFecha.value = cap ? (cap.fecha || "") : "";
  els.capVisto.checked = cap ? Boolean(cap.visto) : false;
  els.capNotas.value = cap ? (cap.notas || "") : "";
  els.modalCapTitulo.textContent = cap ? "Editar capítulo" : "Nuevo capítulo";
  els.btnEliminarCap.hidden = !cap;
  els.modalCap.hidden = false;
}

els.btnNuevoCapitulo?.addEventListener("click", () => abrirModalCapitulo(null));
els.btnCerrarCap?.addEventListener("click", () => (els.modalCap.hidden = true));
els.formCap?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!estadoApp.fichaId) return;
  await guardarRegistro("capitulos_detalle", {
    id: els.capId.value || generarId(),
    medio_id: estadoApp.fichaId,
    temporada: Number(els.capTemp.value) || 1,
    numero: Number(els.capNum.value) || 1,
    nombre: els.capNombre.value.trim(),
    fecha: els.capFecha.value,
    visto: els.capVisto.checked,
    notas: els.capNotas.value.trim()
  });
  els.modalCap.hidden = true;
  await cargarDatos();
});
els.btnEliminarCap?.addEventListener("click", async () => {
  if (!els.capId.value || !confirm("¿Eliminar este capítulo?")) return;
  await eliminarRegistro("capitulos_detalle", els.capId.value);
  els.modalCap.hidden = true;
  await cargarDatos();
});

async function alternarVistoCapitulo(cap) {
  cap.visto = !cap.visto;
  await guardarRegistro("capitulos_detalle", cap);
  await registrarHistorial(cap.medio_id, cap.visto ? "Marcado visto" : "Marcado no visto", `Cap ${cap.numero}`, cap.nombre);
  await cargarDatos();
}

function renderizarCapitulos(medioId) {
  const filtro = els.filtroCapsVisto.value;
  const todos = estadoApp.capitulos
    .filter((c) => c.medio_id === medioId)
    .sort((a, b) => (a.temporada - b.temporada) || (a.numero - b.numero));

  const vistosCount = todos.filter((c) => c.visto).length;
  els.fichaCapitulosResumen.textContent = `${vistosCount} / ${todos.length} vistos`;
  els.barraProgresoWrap.hidden = todos.length === 0;
  els.barraProgresoFill.style.width = todos.length ? `${Math.round((vistosCount / todos.length) * 100)}%` : "0%";

  const caps = todos.filter((c) => {
    if (filtro === "vistos") return Boolean(c.visto);
    if (filtro === "pendientes") return !c.visto;
    return true;
  });

  els.listaCapitulos.innerHTML = caps.length ? "" : '<p class="vacio">No hay capítulos en este filtro.</p>';
  caps.forEach((c) => {
    const card = document.createElement("article");
    card.className = `cap-card ${c.visto ? "visto" : ""}`;
    card.innerHTML = `
      <div class="cap-head">
        <span>T${c.temporada} · #${c.numero} — ${esc(c.nombre)}</span>
        <span class="cap-tag">${c.visto ? "✓ Visto" : "No visto"}</span>
      </div>
      <div class="card-meta">${esc(c.fecha || "Sin fecha")}</div>
      <div class="cap-notas">${esc(c.notas || "Sin notas.")}</div>
      <div class="cap-foot">
        <button class="btn-sec btn-toggle-visto ${c.visto ? "activo" : ""}" type="button">${c.visto ? "Marcar no visto" : "Marcar visto"}</button>
        <button class="btn-sec btn-editar-cap" type="button">Editar</button>
      </div>
    `;
    card.querySelector(".btn-toggle-visto").onclick = () => alternarVistoCapitulo(c);
    card.querySelector(".btn-editar-cap").onclick = () => abrirModalCapitulo(c);
    els.listaCapitulos.appendChild(card);
  });
}

function renderizarFicha(id) {
  const medio = estadoApp.medios.find((m) => m.id === id);
  if (!medio) return cambiarVista(estadoApp.vistaAnterior || "inicio", false);

  els.fichaTipo.textContent = medio.tipo_medio;
  els.fichaTitulo.textContent = medio.titulo;
  els.fichaSinopsis.textContent = medio.sinopsis || "Sin descripción registrada.";
  els.fichaEstadoSelect.value = medio.estado;
  els.fichaPoster.style.backgroundImage = medio.portada ? `url("${medio.portada}")` : "";
  els.fichaPoster.textContent = medio.portada ? "" : medio.titulo;
  els.fichaProgresoTexto.textContent = obtenerTextoProgreso(medio);

  els.fichaExtraBtn.hidden = true;
  if (medio.tipo_medio === "manga") {
    els.fichaExtraBtn.hidden = false;
    els.fichaExtraBtn.textContent = "Tomo siguiente";
    els.fichaExtraBtn.onclick = () => avanzarBloqueSecundario(medio);
  } else if (["serie", "anime", "documental", "otro"].includes(medio.tipo_medio)) {
    els.fichaExtraBtn.hidden = false;
    els.fichaExtraBtn.textContent = "Temporada siguiente";
    els.fichaExtraBtn.onclick = () => avanzarBloqueSecundario(medio);
  }

  els.fichaEstadoSelect.onchange = async (e) => {
    medio.estado = e.target.value;
    await guardarRegistro("medios", medio);
    await registrarHistorial(medio.id, "Cambio de estado", "", medio.estado);
    await cargarDatos();
  };

  const chips = [];
  if (medio.tipo_medio === "videojuego") {
    const d = estadoApp.detalles.videojuego[medio.id] || {};
    chips.push(`Historia: ${d.porcentaje_historia || 0}%`, `General: ${d.porcentaje_total || 0}%`, `Logros: ${d.logros_obtenidos || 0}/${d.logros_totales || 0}`);
  } else if (medio.tipo_medio === "pelicula") {
    const d = estadoApp.detalles.pelicula[medio.id] || {};
    if (d.duracion_min) chips.push(`Duración: ${d.duracion_min} min`);
    if (d.director) chips.push(`Director: ${d.director}`);
  }
  els.fichaMetricas.innerHTML = chips.map((c) => `<span class="metrica-chip">${esc(c)}</span>`).join("");

  renderizarCapitulos(medio.id);

  const items = estadoApp.historial.filter((h) => h.medio_id === medio.id).slice(0, 10);
  els.fichaHistorial.innerHTML = items.length
    ? items.map((h) => `<li>${esc(h.evento)} · ${esc(String(h.valor_anterior))} → ${esc(String(h.valor_nuevo))}</li>`).join("")
    : "<li>Sin movimientos registrados todavía.</li>";

  els.btnFichaEditar.onclick = () => abrirModalEditar(medio);
  els.btnFichaEliminar.onclick = async () => {
    if (!confirm("¿Eliminar este título?")) return;
    for (const s of ["medios", "detalle_episodico", "detalle_manga", "detalle_videojuego", "detalle_pelicula"]) {
      await eliminarRegistro(s, medio.id);
    }
    estadoApp.fichaId = null;
    await cargarDatos();
    cambiarVista(estadoApp.vistaAnterior || "lista", false);
  };
}

function actualizarBloquesFormulario(tipo) {
  els.bloqueEpisodico.hidden = !["serie", "anime", "documental", "otro"].includes(tipo);
  els.bloqueManga.hidden = tipo !== "manga";
  els.bloqueVideojuego.hidden = tipo !== "videojuego";
  els.bloquePelicula.hidden = tipo !== "pelicula";
}

function abrirModalNuevo() {
  els.modalTitulo.textContent = "Nuevo registro";
  els.form.reset();
  els.fId.value = "";
  actualizarBloquesFormulario(els.fTipo.value);
  els.modal.hidden = false;
}

function abrirModalEditar(medio) {
  els.modalTitulo.textContent = "Editar registro";
  els.fId.value = medio.id;
  els.fTitulo.value = medio.titulo;
  els.fTipo.value = medio.tipo_medio;
  els.fEstado.value = medio.estado;
  els.fPortada.value = medio.portada || "";
  els.fSinopsis.value = medio.sinopsis || "";
  actualizarBloquesFormulario(medio.tipo_medio);

  if (["serie", "anime", "documental", "otro"].includes(medio.tipo_medio)) {
    const d = estadoApp.detalles.episodico[medio.id] || {};
    document.getElementById("f-temp-act").value = d.temporada_actual || 1;
    document.getElementById("f-ep-act").value = d.episodio_actual || 0;
    document.getElementById("f-ep-tot").value = d.episodios_totales || "";
  } else if (medio.tipo_medio === "manga") {
    const d = estadoApp.detalles.manga[medio.id] || {};
    document.getElementById("f-tomo-act").value = d.tomo_actual || 0;
    document.getElementById("f-cap-act").value = d.capitulo_actual || 0;
    document.getElementById("f-cap-tot").value = d.capitulos_totales || "";
  } else if (medio.tipo_medio === "videojuego") {
    const d = estadoApp.detalles.videojuego[medio.id] || {};
    document.getElementById("f-pct-hist").value = d.porcentaje_historia || 0;
    document.getElementById("f-pct-gen").value = d.porcentaje_total || 0;
    document.getElementById("f-log-obt").value = d.logros_obtenidos || 0;
    document.getElementById("f-log-tot").value = d.logros_totales || 0;
  } else if (medio.tipo_medio === "pelicula") {
    const d = estadoApp.detalles.pelicula[medio.id] || {};
    document.getElementById("f-duracion").value = d.duracion_min || "";
    document.getElementById("f-director").value = d.director || "";
  }
  els.modal.hidden = false;
}

els.form?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const id = els.fId.value || generarId();
  const tipo = els.fTipo.value;

  await guardarRegistro("medios", {
    id,
    titulo: els.fTitulo.value.trim(),
    tipo_medio: tipo,
    estado: els.fEstado.value,
    portada: els.fPortada.value.trim(),
    sinopsis: els.fSinopsis.value.trim()
  });

  if (["serie", "anime", "documental", "otro"].includes(tipo)) {
    await guardarRegistro("detalle_episodico", {
      medio_id: id,
      temporada_actual: Number(document.getElementById("f-temp-act").value) || 1,
      episodio_actual: Number(document.getElementById("f-ep-act").value) || 0,
      episodios_totales: Number(document.getElementById("f-ep-tot").value) || null
    });
  } else if (tipo === "manga") {
    await guardarRegistro("detalle_manga", {
      medio_id: id,
      tomo_actual: Number(document.getElementById("f-tomo-act").value) || 0,
      capitulo_actual: Number(document.getElementById("f-cap-act").value) || 0,
      capitulos_totales: Number(document.getElementById("f-cap-tot").value) || null
    });
  } else if (tipo === "videojuego") {
    await guardarRegistro("detalle_videojuego", {
      medio_id: id,
      porcentaje_historia: Number(document.getElementById("f-pct-hist").value) || 0,
      porcentaje_total: Number(document.getElementById("f-pct-gen").value) || 0,
      logros_obtenidos: Number(document.getElementById("f-log-obt").value) || 0,
      logros_totales: Number(document.getElementById("f-log-tot").value) || 0
    });
  } else if (tipo === "pelicula") {
    await guardarRegistro("detalle_pelicula", {
      medio_id: id,
      duracion_min: Number(document.getElementById("f-duracion").value) || null,
      director: document.getElementById("f-director").value.trim()
    });
  }

  els.modal.hidden = true;
  await cargarDatos();
});

function comprimirImagen(file, maxAncho = 500, calidad = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => reject(new Error("El archivo no es una imagen válida."));
      img.onload = () => {
        const escala = Math.min(1, maxAncho / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * escala);
        canvas.height = Math.round(img.height * escala);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", calidad));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

els.fPortadaFile?.addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    els.fPortada.value = await comprimirImagen(file);
  } catch (err) {
    alert(err.message);
  } finally {
    e.target.value = "";
  }
});

els.frPortadaFile?.addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    els.frPortada.value = await comprimirImagen(file);
  } catch (err) {
    alert(err.message);
  } finally {
    e.target.value = "";
  }
});

/* Ruleta visual en canvas */
function obtenerPoolRuleta() {
  const est = els.ruletaEstado.value;
  const tipo = els.ruletaTipo ? els.ruletaTipo.value : "";
  return estadoApp.medios.filter((m) => (!est || m.estado === est) && (!tipo || m.tipo_medio === tipo));
}

function dibujarRuleta(items, anguloRad) {
  if (!ctxRuleta || !els.canvasRuleta) return;
  const w = els.canvasRuleta.width;
  const h = els.canvasRuleta.height;
  const cx = w / 2;
  const cy = h / 2;
  const radio = Math.min(cx, cy) - 4;

  ctxRuleta.clearRect(0, 0, w, h);

  if (!items.length) {
    ctxRuleta.fillStyle = "#1e293b";
    ctxRuleta.beginPath();
    ctxRuleta.arc(cx, cy, radio, 0, Math.PI * 2);
    ctxRuleta.fill();
    ctxRuleta.fillStyle = "#e2e8f0";
    ctxRuleta.font = "700 15px system-ui, sans-serif";
    ctxRuleta.textAlign = "center";
    ctxRuleta.fillText("Sin títulos", cx, cy - 36);
    return;
  }

  const visible = items.slice(0, 16);
  const paso = (Math.PI * 2) / visible.length;

  visible.forEach((item, i) => {
    const inicio = anguloRad + i * paso;
    const fin = inicio + paso;

    ctxRuleta.beginPath();
    ctxRuleta.moveTo(cx, cy);
    ctxRuleta.arc(cx, cy, radio, inicio, fin);
    ctxRuleta.closePath();
    ctxRuleta.fillStyle = RULETA_COLORES[i % RULETA_COLORES.length];
    ctxRuleta.fill();
    ctxRuleta.lineWidth = 2;
    ctxRuleta.strokeStyle = "rgba(15, 23, 42, 0.55)";
    ctxRuleta.stroke();

    ctxRuleta.save();
    ctxRuleta.translate(cx, cy);
    ctxRuleta.rotate(inicio + paso / 2);
    ctxRuleta.textAlign = "right";
    ctxRuleta.fillStyle = "#ffffff";
    ctxRuleta.font = "800 12px system-ui, sans-serif";
    ctxRuleta.shadowColor = "rgba(0,0,0,0.65)";
    ctxRuleta.shadowBlur = 4;
    const texto = item.titulo.length > 16 ? item.titulo.slice(0, 15) + "…" : item.titulo;
    ctxRuleta.fillText(texto, radio - 14, 4);
    ctxRuleta.restore();
  });
}

function refrescarRuleta() {
  ruletaPool = obtenerPoolRuleta();
  estadoApp.ruletaCandidatoId = null;
  els.btnRuletaAbrir.hidden = true;
  els.ruletaResultado.textContent = ruletaPool.length
    ? `${ruletaPool.length} título(s) listos. Toca "Girar".`
    : "No hay títulos con ese filtro.";
  dibujarRuleta(ruletaPool, ruletaAngulo);
}

els.btnRuleta?.addEventListener("click", () => {
  els.modalRuleta.hidden = false;
  refrescarRuleta();
});
els.btnCerrarRuleta?.addEventListener("click", () => {
  if (!ruletaGirando) els.modalRuleta.hidden = true;
});
els.ruletaEstado?.addEventListener("change", refrescarRuleta);
els.ruletaTipo?.addEventListener("change", refrescarRuleta);

els.btnGirarRuleta?.addEventListener("click", () => {
  if (ruletaGirando) return;
  ruletaPool = obtenerPoolRuleta();
  if (!ruletaPool.length) {
    refrescarRuleta();
    return;
  }

  const visible = ruletaPool.slice(0, 16);
  const paso = (Math.PI * 2) / visible.length;
  const ganadorIdx = Math.floor(Math.random() * visible.length);
  const ganador = visible[ganadorIdx];

  const centroGajo = ganadorIdx * paso + paso / 2;
  const objetivoBase = (-Math.PI / 2 - centroGajo) % (Math.PI * 2);
  const actualMod = ruletaAngulo % (Math.PI * 2);
  let delta = objetivoBase - actualMod;
  if (delta < 0) delta += Math.PI * 2;

  const vueltas = 5 + Math.floor(Math.random() * 3);
  const inicioAng = ruletaAngulo;
  const finAng = inicioAng + vueltas * Math.PI * 2 + delta;
  const duracion = 3600;
  const inicioTiempo = performance.now();

  ruletaGirando = true;
  els.btnGirarRuleta.disabled = true;
  els.btnRuletaAbrir.hidden = true;
  els.ruletaResultado.textContent = "Girando...";

  function animar(ahora) {
    const t = Math.min(1, (ahora - inicioTiempo) / duracion);
    const easeOut = 1 - Math.pow(1 - t, 3.5);
    ruletaAngulo = inicioAng + (finAng - inicioAng) * easeOut;
    dibujarRuleta(visible, ruletaAngulo);

    if (t < 1) {
      requestAnimationFrame(animar);
    } else {
      ruletaGirando = false;
      els.btnGirarRuleta.disabled = false;
      estadoApp.ruletaCandidatoId = ganador.id;
      els.ruletaResultado.textContent = `Ganador: ${ganador.titulo} (${ganador.tipo_medio})`;
      els.btnRuletaAbrir.hidden = false;
    }
  }

  requestAnimationFrame(animar);
});

els.btnRuletaAbrir?.addEventListener("click", () => {
  if (!estadoApp.ruletaCandidatoId) return;
  els.modalRuleta.hidden = true;
  estadoApp.fichaId = estadoApp.ruletaCandidatoId;
  cambiarVista("ficha");
});

els.btnGuardarAjustes?.addEventListener("click", () => {
  estadoApp.cfg = {
    tituloApp: els.cfgTituloApp.value.trim() || "Mi Catálogo",
    tema: els.cfgTema.value,
    acento: els.cfgAcento.value,
    mostrarTipo: els.cfgMostrarTipo.checked,
    mostrarEstado: els.cfgMostrarEstado.checked
  };
  localStorage.setItem(CFG_KEY, JSON.stringify(estadoApp.cfg));
  aplicarConfiguracion();
  renderizarLista();
});
els.cfgMostrarTipo?.addEventListener("change", () => { estadoApp.cfg.mostrarTipo = els.cfgMostrarTipo.checked; aplicarConfiguracion(); renderizarLista(); });
els.cfgMostrarEstado?.addEventListener("change", () => { estadoApp.cfg.mostrarEstado = els.cfgMostrarEstado.checked; aplicarConfiguracion(); renderizarLista(); });

els.btnExportar?.addEventListener("click", async () => {
  const paquete = await exportarRespaldo();
  const blob = new Blob([JSON.stringify(paquete, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `respaldo-catalogo-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
});
els.inputImportar?.addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const paquete = JSON.parse(await file.text());
    const reemplazar = confirm("Aceptar = Reemplazar todo\nCancelar = Combinar lo más reciente");
    const res = await importarRespaldo(paquete, reemplazar ? "reemplazar" : "combinar");
    alert(`Listo. Agregados: ${res.agregados}, Actualizados: ${res.actualizados}`);
    await cargarDatos();
  } catch (err) {
    alert("Error al importar: " + err.message);
  } finally {
    e.target.value = "";
  }
});

document.querySelectorAll(".desktop-nav button, .bottom-nav button").forEach((btn) => btn.addEventListener("click", () => cambiarVista(btn.dataset.vista)));
els.btnVolverFicha?.addEventListener("click", () => cambiarVista(estadoApp.vistaAnterior || "inicio", false));
els.btnNuevo?.addEventListener("click", abrirModalNuevo);
els.btnCerrarModal?.addEventListener("click", () => (els.modal.hidden = true));
els.fTipo?.addEventListener("change", (e) => actualizarBloquesFormulario(e.target.value));
els.btnModoVista?.addEventListener("click", () => { estadoApp.modoTabla = !estadoApp.modoTabla; renderizarLista(); });
els.ordenLista?.addEventListener("change", renderizarLista);
els.buscador?.addEventListener("input", renderizarLista);
els.filtroTipo?.addEventListener("change", renderizarLista);
els.filtroEstado?.addEventListener("change", renderizarLista);
els.filtroCapsVisto?.addEventListener("change", () => { if (estadoApp.fichaId) renderizarCapitulos(estadoApp.fichaId); });

cargarConfiguracion();
cargarDatos();
