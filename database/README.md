# Base de datos MongoDB — Sa Festa (`sa_festa`)

Implementación en **MongoDB** del diseño conceptual, lógico y físico validado previamente en [`docs/base-de-datos/Diseno_BD_SaFesta_GBD_SJO.docx`](../docs/base-de-datos/Diseno_BD_SaFesta_GBD_SJO.docx).

---

## 1. Paso del Modelo Relacional (GBD · 3FN) a MongoDB

En GBD normalizamos el diseño en **6 entidades → 9 tablas (3FN)**. Al trasladarlo a un motor documental como **MongoDB**, optimizamos las consultas de la web agrupando en **4 colecciones**:

| Entidad / Tabla GBD | Destino en MongoDB | Estrategia aplicada |
| :--- | :--- | :--- |
| `Fiestas` | Colección **`fiestas`** | Documento principal de la vista maestra (`/festes`) y detalle (`/festes/[slug]`). |
| `Ediciones` (`1:N` con `Fiestas`) | Array **`fiestas.ediciones`** | **Embebido**: cada edición pertenece solo a una fiesta y siempre se muestra junto a su ficha. |
| `Tipos` + `Fiestas_tipos` (`M:N`) | Colección **`tipos`** + array **`fiestas.tipos_slugs`** | **Referenciado por `slug`**: evita duplicar descripciones de categorías y permite filtrar con índice *multikey*. |
| `Municipios` + `Ubicaciones` (`1:N`) | Colección **`municipios`** con array **`municipios.ubicaciones`** | **Embebido + GeoJSON**: las ubicaciones dependen de su municipio y añaden campo `geo` (`Point`) con índice `2dsphere` para `/mapa`. |
| `Fiestas_ubicaciones` (`M:N`) | Arrays **`fiestas.municipios_slugs`** y **`fiestas.ubicaciones_codigos`** | **Referenciado**: permite filtrar fiestas por municipio o pintar varios puntos en el mapa (p. ej. *Es Firó*). |
| `Usuarios` + `Usuarios_fiestas` (`M:N`) | Colección **`usuarios`** con array **`usuarios.fiestas_guardadas`** | **Embebido en usuario**: al borrar la cuenta del usuario se eliminan automáticamente sus fiestas guardadas (cumple la política de privacidad de *Sa Festa*). |

---

## 2. Estructura de archivos

```text
database/
├── schemas/                     # Validadores oficiales $jsonSchema (validationLevel: strict)
│   ├── tipos.schema.json
│   ├── municipios.schema.json
│   ├── fiestas.schema.json
│   └── usuarios.schema.json
├── data/                        # Dataset real extraído de Sa Festa
│   ├── tipos.json               # 6 tipos de fiesta
│   ├── municipios.json          # 14 municipios de Mallorca + 35 ubicaciones con coordenadas GeoJSON
│   ├── fiestas.json             # 23 fiestas reales completas con ediciones y créditos verificados
│   └── usuarios.json            # 2 usuarios de demostración con contraseñas hasheadas
├── init/
│   └── 01_init_safesta.js       # Script mongosh ejecutado automáticamente por Docker
├── seed.mjs                     # Script Node.js idempotente (local o MongoDB Atlas)
├── package.json
├── docker-compose.yml           # MongoDB 7 + Mongo Express (UI web en localhost:8081)
└── README.md
```

---

## 3. Índices configurados

| Colección | Índice | Tipo | Para qué sirve en la web |
| :--- | :--- | :--- | :--- |
| `tipos` | `slug`, `nombre` | `unique` | Evitar duplicados y resolver filtro `/festes?tipus=...` |
| `municipios` | `slug`, `nombre`, `ubicaciones.codigo` | `unique` | Identificadores únicos de pueblos y ubicaciones |
| `municipios` | `ubicaciones.geo` | `2dsphere` | Consultas geoespaciales («Veure festes a prop») y `/mapa` |
| `fiestas` | `slug` | `unique` | Ruta única `/festes/[slug]` |
| `fiestas` | `tipos_slugs`, `municipios_slugs`, `ubicaciones_codigos` | *multikey* | Filtros rápidos en `/festes` y `/mapa` |
| `fiestas` | `ediciones.estado`, `ediciones.fecha_inicio` | compuesto | Agenda mensual/diaria de `/calendari` |
| `fiestas` | `nombre`, `descripcion`, `periodo_habitual` | `text` | Buscador principal «Cerca una festa o un poble» |
| `usuarios` | `email` | `unique` | Login y registro sin correos duplicados |
| `usuarios` | `fiestas_guardadas` | *multikey* | Consulta rápida de fiestas guardadas por usuario |

---

## 4. Cómo levantar y cargar la base de datos

### Opción A — Con Docker (1 comando, incluye interfaz web Mongo Express)

```bash
cd database
docker compose up -d
```

* **MongoDB** queda disponible en `mongodb://localhost:27017/sa_festa` ya inicializado con esquemas, índices y las 23 fiestas.
* **Mongo Express (panel visual)** queda disponible en `http://localhost:8081` para inspeccionar colecciones y documentos (ideal para la presentación presencial).

### Opción B — Con Node.js contra MongoDB local o MongoDB Atlas

```bash
cd database
npm install
# Local (por defecto usa mongodb://localhost:27017 y BD sa_festa)
npm run seed

# O contra MongoDB Atlas:
# PowerShell: $env:MONGODB_URI="mongodb+srv://usuario:clave@cluster.mongodb.net/"; npm run seed
```

---

## 5. Consultas de ejemplo en `mongosh`

```javascript
use sa_festa;

// 1. Fiestas de tipo 'foguerons-dimonis'
db.fiestas.find(
  { tipos_slugs: "foguerons-dimonis" },
  { nombre: 1, periodo_habitual: 1, municipios_slugs: 1, _id: 0 }
);

// 2. Búsqueda de texto libre (buscador de la home)
db.fiestas.find(
  { $text: { $search: "dimonis foguerons" } },
  { nombre: 1, slug: 1, score: { $meta: "textScore" } }
).sort({ score: { $meta: "textScore" } });

// 3. Ediciones confirmadas (para /calendari)
db.fiestas.find(
  { "ediciones.estado": "confirmada" },
  { nombre: 1, "ediciones.$": 1, _id: 0 }
);

// 4. Fiestas guardadas por un usuario con $lookup
db.usuarios.aggregate([
  { $match: { email: "maria.pons@ejemplo.es" } },
  {
    $lookup: {
      from: "fiestas",
      localField: "fiestas_guardadas",
      foreignField: "slug",
      as: "detalle_fiestas"
    }
  },
  { $project: { email: 1, nombre: 1, "detalle_fiestas.nombre": 1, _id: 0 } }
]);
```
