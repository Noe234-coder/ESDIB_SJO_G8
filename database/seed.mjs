import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MongoClient } from "mongodb";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017";
const DB_NAME = process.env.MONGODB_DB || "sa_festa";

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(__dirname, relPath), "utf8"));
}

function toDate(value) {
  return value ? new Date(`${value}T00:00:00.000Z`) : null;
}

async function ensureCollection(db, name, validator) {
  const existing = await db.listCollections({ name }).toArray();
  if (existing.length === 0) {
    await db.createCollection(name, {
      validator,
      validationLevel: "strict",
      validationAction: "error",
    });
    console.log(`[OK] Colección '${name}' creada con validador $jsonSchema.`);
  } else {
    await db.command({
      collMod: name,
      validator,
      validationLevel: "strict",
      validationAction: "error",
    });
    console.log(`[OK] Validador $jsonSchema actualizado en '${name}'.`);
  }
}

async function main() {
  const client = new MongoClient(MONGODB_URI);
  try {
    await client.connect();
    const db = client.db(DB_NAME);
    console.log(`Conectado a MongoDB (${DB_NAME})`);

    // 1. Crear o actualizar colecciones con validadores $jsonSchema
    const collectionNames = ["tipos", "municipios", "fiestas", "usuarios"];
    for (const col of collectionNames) {
      const schema = readJson(`schemas/${col}.schema.json`);
      await ensureCollection(db, col, schema);
    }

    // 2. Crear índices
    await db.collection("tipos").createIndexes([
      { key: { slug: 1 }, unique: true, name: "uq_tipos_slug" },
      { key: { nombre: 1 }, unique: true, name: "uq_tipos_nombre" },
    ]);

    await db.collection("municipios").createIndexes([
      { key: { slug: 1 }, unique: true, name: "uq_municipios_slug" },
      { key: { nombre: 1 }, unique: true, name: "uq_municipios_nombre" },
      { key: { "ubicaciones.codigo": 1 }, unique: true, name: "uq_ubicaciones_codigo" },
      { key: { "ubicaciones.geo": "2dsphere" }, name: "idx_ubicaciones_geo_2dsphere" },
    ]);

    await db.collection("fiestas").createIndexes([
      { key: { slug: 1 }, unique: true, name: "uq_fiestas_slug" },
      { key: { tipos_slugs: 1 }, name: "idx_fiestas_tipos" },
      { key: { municipios_slugs: 1 }, name: "idx_fiestas_municipios" },
      { key: { ubicaciones_codigos: 1 }, name: "idx_fiestas_ubicaciones" },
      { key: { "ediciones.estado": 1, "ediciones.fecha_inicio": 1 }, name: "idx_fiestas_ediciones_calendario" },
      {
        key: { nombre: "text", descripcion: "text", periodo_habitual: "text" },
        default_language: "spanish",
        name: "idx_fiestas_busqueda_texto",
      },
    ]);

    await db.collection("usuarios").createIndexes([
      { key: { email: 1 }, unique: true, name: "uq_usuarios_email" },
      { key: { fiestas_guardadas: 1 }, name: "idx_usuarios_fiestas_guardadas" },
    ]);
    console.log("[OK] Índices creados correctamente.");

    // 3. Cargar datos de forma idempotente (upsert por clave alternativa única)
    const tipos = readJson("data/tipos.json");
    for (const doc of tipos) {
      await db.collection("tipos").replaceOne({ slug: doc.slug }, doc, { upsert: true });
    }

    const municipios = readJson("data/municipios.json");
    for (const doc of municipios) {
      await db.collection("municipios").replaceOne({ slug: doc.slug }, doc, { upsert: true });
    }

    const fiestasRaw = readJson("data/fiestas.json");
    for (const raw of fiestasRaw) {
      const doc = {
        ...raw,
        fecha_revision: toDate(raw.fecha_revision),
        ediciones: raw.ediciones.map((ed) => ({
          ...ed,
          fecha_inicio: toDate(ed.fecha_inicio),
          fecha_fin: toDate(ed.fecha_fin),
          fecha_comprobacion: toDate(ed.fecha_comprobacion),
        })),
      };
      await db.collection("fiestas").replaceOne({ slug: doc.slug }, doc, { upsert: true });
    }

    const usuarios = readJson("data/usuarios.json");
    for (const doc of usuarios) {
      await db.collection("usuarios").replaceOne({ email: doc.email }, doc, { upsert: true });
    }

    // 4. Resumen final
    console.log("\n=== Carga inicial completada en MongoDB ===");
    for (const col of collectionNames) {
      const count = await db.collection(col).countDocuments();
      console.log(` - ${col}: ${count} documentos`);
    }
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error("Error ejecutando seed.mjs:", err);
  process.exit(1);
});
