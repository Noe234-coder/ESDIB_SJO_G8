// Script de inicialización automática para mongosh / Docker (/docker-entrypoint-initdb.d/)
// Crea la base de datos 'sa_festa' con validadores $jsonSchema, índices y datos reales.

const fs = require("fs");
const BASE_DIR = "/safesta-db";
const dbSaFesta = db.getSiblingDB("sa_festa");

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(`${BASE_DIR}/${relPath}`, "utf8"));
}

function toDate(value) {
  return value ? new Date(`${value}T00:00:00.000Z`) : null;
}

const collections = ["tipos", "municipios", "fiestas", "usuarios"];
const existingNames = dbSaFesta.getCollectionNames();

for (const name of collections) {
  const validator = readJson(`schemas/${name}.schema.json`);
  if (!existingNames.includes(name)) {
    dbSaFesta.createCollection(name, {
      validator,
      validationLevel: "strict",
      validationAction: "error",
    });
  } else {
    dbSaFesta.runCommand({
      collMod: name,
      validator,
      validationLevel: "strict",
      validationAction: "error",
    });
  }
}

// Índices
dbSaFesta.tipos.createIndex({ slug: 1 }, { unique: true, name: "uq_tipos_slug" });
dbSaFesta.tipos.createIndex({ nombre: 1 }, { unique: true, name: "uq_tipos_nombre" });

dbSaFesta.municipios.createIndex({ slug: 1 }, { unique: true, name: "uq_municipios_slug" });
dbSaFesta.municipios.createIndex({ nombre: 1 }, { unique: true, name: "uq_municipios_nombre" });
dbSaFesta.municipios.createIndex({ "ubicaciones.codigo": 1 }, { unique: true, name: "uq_ubicaciones_codigo" });
dbSaFesta.municipios.createIndex({ "ubicaciones.geo": "2dsphere" }, { name: "idx_ubicaciones_geo_2dsphere" });

dbSaFesta.fiestas.createIndex({ slug: 1 }, { unique: true, name: "uq_fiestas_slug" });
dbSaFesta.fiestas.createIndex({ tipos_slugs: 1 }, { name: "idx_fiestas_tipos" });
dbSaFesta.fiestas.createIndex({ municipios_slugs: 1 }, { name: "idx_fiestas_municipios" });
dbSaFesta.fiestas.createIndex({ ubicaciones_codigos: 1 }, { name: "idx_fiestas_ubicaciones" });
dbSaFesta.fiestas.createIndex({ "ediciones.estado": 1, "ediciones.fecha_inicio": 1 }, { name: "idx_fiestas_ediciones_calendario" });
dbSaFesta.fiestas.createIndex(
  { nombre: "text", descripcion: "text", periodo_habitual: "text" },
  { default_language: "spanish", name: "idx_fiestas_busqueda_texto" }
);

dbSaFesta.usuarios.createIndex({ email: 1 }, { unique: true, name: "uq_usuarios_email" });
dbSaFesta.usuarios.createIndex({ fiestas_guardadas: 1 }, { name: "idx_usuarios_fiestas_guardadas" });

// Carga de datos (idempotente)
for (const doc of readJson("data/tipos.json")) {
  dbSaFesta.tipos.replaceOne({ slug: doc.slug }, doc, { upsert: true });
}

for (const doc of readJson("data/municipios.json")) {
  dbSaFesta.municipios.replaceOne({ slug: doc.slug }, doc, { upsert: true });
}

for (const raw of readJson("data/fiestas.json")) {
  const doc = Object.assign({}, raw, {
    fecha_revision: toDate(raw.fecha_revision),
    ediciones: raw.ediciones.map((ed) =>
      Object.assign({}, ed, {
        fecha_inicio: toDate(ed.fecha_inicio),
        fecha_fin: toDate(ed.fecha_fin),
        fecha_comprobacion: toDate(ed.fecha_comprobacion),
      })
    ),
  });
  dbSaFesta.fiestas.replaceOne({ slug: doc.slug }, doc, { upsert: true });
}

for (const doc of readJson("data/usuarios.json")) {
  dbSaFesta.usuarios.replaceOne({ email: doc.email }, doc, { upsert: true });
}

print("=== Sa Festa MongoDB inicializado correctamente ===");
print("tipos:", dbSaFesta.tipos.countDocuments());
print("municipios:", dbSaFesta.municipios.countDocuments());
print("fiestas:", dbSaFesta.fiestas.countDocuments());
print("usuarios:", dbSaFesta.usuarios.countDocuments());
