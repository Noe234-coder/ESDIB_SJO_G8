import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MongoClient } from "mongodb";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, "../../database/data");

const MONGODB_URI = process.env.MONGODB_URI || "";
const MONGODB_DB = process.env.MONGODB_DB || "sa_festa";

let client = null;
let db = null;
let mode = "fallback-json";
let fallbackCache = null;

function loadFallbackData() {
  if (fallbackCache) return fallbackCache;
  const read = (file) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), "utf8"));
  fallbackCache = {
    tipos: read("tipos.json"),
    municipios: read("municipios.json"),
    fiestas: read("fiestas.json"),
  };
  return fallbackCache;
}

export async function initDatabase() {
  if (!MONGODB_URI) {
    mode = "fallback-json";
    console.log("[DB] MONGODB_URI no definida -> usando dataset JSON local (database/data/).");
    return;
  }
  try {
    client = new MongoClient(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    await client.connect();
    await client.db(MONGODB_DB).command({ ping: 1 });
    db = client.db(MONGODB_DB);
    mode = "mongodb";
    console.log(`[DB] Conectado correctamente a MongoDB (${MONGODB_DB}).`);
  } catch (err) {
    mode = "fallback-json";
    db = null;
    console.warn(`[DB] No se pudo conectar a MongoDB (${err.message}). Activando fallback JSON.`);
  }
}

export function getDbMode() {
  return mode;
}

function normalizeStr(str) {
  return (str || "")
    .toString()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export async function getTipos() {
  if (db) {
    return db.collection("tipos").find({}, { projection: { _id: 0 } }).sort({ nombre: 1 }).toArray();
  }
  return [...loadFallbackData().tipos].sort((a, b) => a.nombre.localeCompare(b.nombre, "ca"));
}

export async function getMunicipios() {
  if (db) {
    return db.collection("municipios").find({}, { projection: { _id: 0 } }).sort({ nombre: 1 }).toArray();
  }
  return [...loadFallbackData().municipios].sort((a, b) => a.nombre.localeCompare(b.nombre, "ca"));
}

export async function findFiestas({ q = "", municipi = "", tipus = "", estat = "", ordre = "nom" } = {}) {
  let list;
  if (db) {
    const filter = {};
    if (municipi) filter.municipios_slugs = municipi;
    if (tipus) filter.tipos_slugs = tipus;
    if (estat) filter.estado = estat;
    list = await db.collection("fiestas").find(filter, { projection: { _id: 0 } }).toArray();
  } else {
    list = [...loadFallbackData().fiestas];
    if (municipi) list = list.filter((f) => f.municipios_slugs.includes(municipi));
    if (tipus) list = list.filter((f) => f.tipos_slugs.includes(tipus));
    if (estat) list = list.filter((f) => f.estado === estat);
  }

  if (q && q.trim()) {
    const needle = normalizeStr(q.trim());
    list = list.filter(
      (f) =>
        normalizeStr(f.nombre).includes(needle) ||
        normalizeStr(f.descripcion).includes(needle) ||
        normalizeStr(f.periodo_habitual).includes(needle) ||
        f.municipios_slugs.some((m) => normalizeStr(m).includes(needle))
    );
  }

  if (ordre === "confirmades") {
    const rank = { confirmada: 0, pendiente: 1, aplazada: 2, cancelada: 3 };
    list.sort((a, b) => {
      const ra = rank[a.estado] ?? 9;
      const rb = rank[b.estado] ?? 9;
      if (ra !== rb) return ra - rb;
      return a.nombre.localeCompare(b.nombre, "ca");
    });
  } else {
    list.sort((a, b) => a.nombre.localeCompare(b.nombre, "ca"));
  }

  return list;
}

export async function getFiestaBySlug(slug) {
  let fiesta;
  if (db) {
    fiesta = await db.collection("fiestas").findOne({ slug }, { projection: { _id: 0 } });
  } else {
    fiesta = loadFallbackData().fiestas.find((f) => f.slug === slug) || null;
  }
  if (!fiesta) return null;

  const [tipos, municipios, todas] = await Promise.all([
    getTipos(),
    getMunicipios(),
    findFiestas({}),
  ]);

  const tipoMap = Object.fromEntries(tipos.map((t) => [t.slug, t]));
  const ubMap = {};
  const munMap = {};
  for (const m of municipios) {
    munMap[m.slug] = m.nombre;
    for (const u of m.ubicaciones || []) {
      ubMap[u.codigo] = { ...u, municipio_nombre: m.nombre, municipio_slug: m.slug };
    }
  }

  const tiposDetalle = fiesta.tipos_slugs.map((s) => tipoMap[s]).filter(Boolean);
  const ubicacionesDetalle = fiesta.ubicaciones_codigos.map((c) => ubMap[c]).filter(Boolean);
  const municipiosNombres = fiesta.municipios_slugs.map((s) => munMap[s] || s);

  const relacionadas = todas
    .filter((other) => other.slug !== fiesta.slug)
    .map((other) => {
      const sameMun = other.municipios_slugs.some((m) => fiesta.municipios_slugs.includes(m));
      const sameTipo = other.tipos_slugs.some((t) => fiesta.tipos_slugs.includes(t));
      return { fiesta: other, score: (sameMun ? 2 : 0) + (sameTipo ? 1 : 0) };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.fiesta.nombre.localeCompare(b.fiesta.nombre, "ca"))
    .slice(0, 4)
    .map((x) => x.fiesta);

  return {
    ...fiesta,
    tipos_detalle: tiposDetalle,
    municipios_nombres: municipiosNombres,
    ubicaciones_detalle: ubicacionesDetalle,
    relacionadas,
  };
}

export async function getMapPoints() {
  const [municipios, fiestas] = await Promise.all([getMunicipios(), findFiestas({})]);
  const ubMap = {};
  for (const m of municipios) {
    for (const u of m.ubicaciones || []) {
      ubMap[u.codigo] = { ...u, municipio_nombre: m.nombre, municipio_slug: m.slug };
    }
  }

  const points = [];
  for (const f of fiestas) {
    for (const code of f.ubicaciones_codigos) {
      const u = ubMap[code];
      if (u) {
        points.push({
          codigo: u.codigo,
          ubicacion: u.nombre,
          municipio: u.municipio_nombre,
          latitud: u.latitud,
          longitud: u.longitud,
          precision: u.precision,
          fiesta_slug: f.slug,
          fiesta_nombre: f.nombre,
          periodo_habitual: f.periodo_habitual,
          estado: f.estado,
        });
      }
    }
  }
  return points;
}

export async function getHealth() {
  const [fiestas, tipos, municipios] = await Promise.all([
    findFiestas({}),
    getTipos(),
    getMunicipios(),
  ]);
  return {
    status: "ok",
    database_mode: mode,
    database_name: MONGODB_DB,
    counts: {
      fiestas: fiestas.length,
      tipos: tipos.length,
      municipios: municipios.length,
    },
  };
}
