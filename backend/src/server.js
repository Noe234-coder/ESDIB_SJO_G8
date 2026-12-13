import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import {
  initDatabase,
  getDbMode,
  getTipos,
  getMunicipios,
  findFiestas,
  getFiestaBySlug,
  getMapPoints,
  getHealth,
} from "./db.js";
import {
  renderFestesMaster,
  renderFestaDetail,
  renderMapaPage,
  renderSobrePage,
  renderContactePage,
  renderNotFound,
} from "./views.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ESDIB_DIR = path.resolve(__dirname, "../../frontend/Sa Festa");
const PUBLIC_DIR = path.resolve(__dirname, "../public");

const PORT = Number(process.env.PORT) || 3000;
const app = express();

app.use(express.urlencoded({ extended: false }));
app.use(express.json());

// Servir estilos e imágenes oficiales de ESDIB + extensión responsive
app.get("/Estilos.css", (_req, res) => res.sendFile(path.join(ESDIB_DIR, "Estilos.css")));
app.use("/imagenes", express.static(path.join(ESDIB_DIR, "imagenes")));
app.use(express.static(PUBLIC_DIR));

// ==========================================================
// API REST (JSON)
// ==========================================================
app.get("/api/health", async (_req, res, next) => {
  try {
    res.json(await getHealth());
  } catch (err) {
    next(err);
  }
});

app.get("/api/tipos", async (_req, res, next) => {
  try {
    res.json(await getTipos());
  } catch (err) {
    next(err);
  }
});

app.get("/api/municipios", async (_req, res, next) => {
  try {
    res.json(await getMunicipios());
  } catch (err) {
    next(err);
  }
});

app.get("/api/fiestas", async (req, res, next) => {
  try {
    const { q = "", municipi = "", tipus = "", estat = "", ordre = "nom" } = req.query;
    const fiestas = await findFiestas({ q, municipi, tipus, estat, ordre });
    res.json({ total: fiestas.length, fiestas });
  } catch (err) {
    next(err);
  }
});

app.get("/api/fiestas/:slug", async (req, res, next) => {
  try {
    const fiesta = await getFiestaBySlug(req.params.slug);
    if (!fiesta) return res.status(404).json({ error: "Fiesta no encontrada" });
    res.json(fiesta);
  } catch (err) {
    next(err);
  }
});

app.get("/api/mapa", async (_req, res, next) => {
  try {
    res.json(await getMapPoints());
  } catch (err) {
    next(err);
  }
});

// ==========================================================
// VISTAS WEB DINÁMICAS (MAESTRA-DETALLE) Y ESTÁTICAS
// ==========================================================
app.get("/", (_req, res) => res.redirect("/festes"));

app.get("/festes", async (req, res, next) => {
  try {
    const filters = {
      q: String(req.query.q || ""),
      municipi: String(req.query.municipi || ""),
      tipus: String(req.query.tipus || ""),
      estat: String(req.query.estat || ""),
      ordre: String(req.query.ordre || "nom"),
    };
    const [fiestas, tipos, municipios] = await Promise.all([
      findFiestas(filters),
      getTipos(),
      getMunicipios(),
    ]);
    res.send(renderFestesMaster({ fiestas, tipos, municipios, filters, dbMode: getDbMode() }));
  } catch (err) {
    next(err);
  }
});

app.get("/festes/:slug", async (req, res, next) => {
  try {
    const fiesta = await getFiestaBySlug(req.params.slug);
    if (!fiesta) {
      return res.status(404).send(renderNotFound({ dbMode: getDbMode() }));
    }
    res.send(renderFestaDetail({ fiesta, dbMode: getDbMode() }));
  } catch (err) {
    next(err);
  }
});

app.get("/mapa", async (_req, res, next) => {
  try {
    const points = await getMapPoints();
    res.send(renderMapaPage({ points, dbMode: getDbMode() }));
  } catch (err) {
    next(err);
  }
});

app.get("/sobre-sa-festa", (_req, res) => {
  res.send(renderSobrePage({ dbMode: getDbMode() }));
});

app.get("/contacte", (_req, res) => {
  res.send(renderContactePage({ sent: false, dbMode: getDbMode() }));
});

app.post("/contacte", (_req, res) => {
  res.send(renderContactePage({ sent: true, dbMode: getDbMode() }));
});

app.use((_req, res) => {
  res.status(404).send(renderNotFound({ dbMode: getDbMode() }));
});

app.use((err, _req, res, _next) => {
  console.error("[ERROR]", err);
  res.status(500).send("Error intern del servidor.");
});

await initDatabase();
app.listen(PORT, "0.0.0.0", () => {
  console.log(`Sa Festa escoltant a http://localhost:${PORT} (mode: ${getDbMode()})`);
});
