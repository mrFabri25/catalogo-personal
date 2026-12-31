/**
 * db.js — Base de datos offline (IndexedDB) para el Catálogo Audiovisual
 */

const DB_NAME = "catalogoAudiovisualDB";
const DB_VERSION = 2;

const STORES = [
  "medios",
  "detalle_episodico",
  "detalle_pelicula",
  "detalle_manga",
  "detalle_videojuego",
  "franquicias",
  "franquicia_medios",
  "relaciones_medios",
  "generos",
  "medio_genero",
  "listas_especiales",
  "medio_lista",
  "capitulos_detalle",
  "historial_progreso"
];

function abrirDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      if (!db.objectStoreNames.contains("medios")) {
        const s = db.createObjectStore("medios", { keyPath: "id" });
        s.createIndex("tipo_medio", "tipo_medio", { unique: false });
        s.createIndex("estado", "estado", { unique: false });
        s.createIndex("actualizado_en", "actualizado_en", { unique: false });
      }

      ["detalle_episodico", "detalle_pelicula", "detalle_manga", "detalle_videojuego"].forEach((nombre) => {
        if (!db.objectStoreNames.contains(nombre)) {
          db.createObjectStore(nombre, { keyPath: "medio_id" });
        }
      });

      if (!db.objectStoreNames.contains("franquicias")) {
        db.createObjectStore("franquicias", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("franquicia_medios")) {
        const s = db.createObjectStore("franquicia_medios", { keyPath: "id" });
        s.createIndex("franquicia_id", "franquicia_id", { unique: false });
        s.createIndex("medio_id", "medio_id", { unique: false });
      }
      if (!db.objectStoreNames.contains("relaciones_medios")) {
        const s = db.createObjectStore("relaciones_medios", { keyPath: "id" });
        s.createIndex("medio_origen_id", "medio_origen_id", { unique: false });
        s.createIndex("medio_destino_id", "medio_destino_id", { unique: false });
      }

      ["generos", "listas_especiales"].forEach((nombre) => {
        if (!db.objectStoreNames.contains(nombre)) {
          db.createObjectStore(nombre, { keyPath: "id" });
        }
      });
      if (!db.objectStoreNames.contains("medio_genero")) {
        const s = db.createObjectStore("medio_genero", { keyPath: "id" });
        s.createIndex("medio_id", "medio_id", { unique: false });
      }
      if (!db.objectStoreNames.contains("medio_lista")) {
        const s = db.createObjectStore("medio_lista", { keyPath: "id" });
        s.createIndex("lista_id", "lista_id", { unique: false });
        s.createIndex("medio_id", "medio_id", { unique: false });
      }
      if (!db.objectStoreNames.contains("capitulos_detalle")) {
        const s = db.createObjectStore("capitulos_detalle", { keyPath: "id" });
        s.createIndex("medio_id", "medio_id", { unique: false });
      }
      if (!db.objectStoreNames.contains("historial_progreso")) {
        const s = db.createObjectStore("historial_progreso", { keyPath: "id" });
        s.createIndex("medio_id", "medio_id", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function generarId() {
  return (typeof crypto !== "undefined" && crypto.randomUUID)
    ? crypto.randomUUID()
    : "id-" + Date.now() + "-" + Math.random().toString(36).slice(2, 9);
}

async function guardarRegistro(storeName, registro) {
  const db = await abrirDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);

    if (storeName === "medios") {
      registro.actualizado_en = new Date().toISOString();
      if (!registro.creado_en) registro.creado_en = registro.actualizado_en;
    }

    const req = store.put(registro);
    req.onsuccess = () => resolve(registro);
    req.onerror = () => reject(req.error);
  });
}

async function obtenerPorId(storeName, id) {
  const db = await abrirDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const req = tx.objectStore(storeName).get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

async function obtenerTodos(storeName) {
  const db = await abrirDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

async function eliminarRegistro(storeName, id) {
  const db = await abrirDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const req = tx.objectStore(storeName).delete(id);
    req.onsuccess = () => resolve(true);
    req.onerror = () => reject(req.error);
  });
}

async function exportarRespaldo() {
  const datos = {};
  for (const store of STORES) {
    datos[store] = await obtenerTodos(store);
  }
  return {
    version_esquema: DB_VERSION,
    exportado_en: new Date().toISOString(),
    datos
  };
}

async function importarRespaldo(paquete, modo = "combinar") {
  if (!paquete || !paquete.datos) {
    throw new Error("El archivo .json no tiene un formato válido.");
  }

  const db = await abrirDB();
  let agregados = 0;
  let actualizados = 0;

  for (const storeName of STORES) {
    const registros = paquete.datos[storeName] || [];

    if (modo === "reemplazar") {
      await new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, "readwrite");
        const store = tx.objectStore(storeName);
        store.clear();
        registros.forEach((r) => store.put(r));
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      agregados += registros.length;
    } else {
      for (const nuevo of registros) {
        const key = storeName.startsWith("detalle_") ? nuevo.medio_id : nuevo.id;
        const existente = await obtenerPorId(storeName, key);

        if (!existente) {
          await guardarRegistro(storeName, nuevo);
          agregados++;
        } else if (storeName === "medios") {
          const fechaNueva = new Date(nuevo.actualizado_en || 0).getTime();
          const fechaActual = new Date(existente.actualizado_en || 0).getTime();
          if (fechaNueva > fechaActual) {
            await guardarRegistro(storeName, nuevo);
            actualizados++;
          }
        } else {
          await guardarRegistro(storeName, nuevo);
          actualizados++;
        }
      }
    }
  }

  return { agregados, actualizados };
}