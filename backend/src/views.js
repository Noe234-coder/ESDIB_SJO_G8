function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDateEs(val) {
  if (!val) return null;
  const d = val instanceof Date ? val : new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = d.getUTCFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function resolvePhotoUrl(fotoUrl) {
  if (!fotoUrl) return "/imagenes/imagen_soporte.jpg";
  if (fotoUrl.startsWith("http://") || fotoUrl.startsWith("https://")) return fotoUrl;
  return `https://sa-festa.vercel.app${fotoUrl}`;
}

function estadoBadge(estado) {
  const labels = {
    confirmada: ["Data confirmada", "badge-confirmada"],
    pendiente: ["Període habitual", "badge-pendiente"],
    cancelada: ["Cancel·lada", "badge-cancelada"],
    aplazada: ["Ajornada", "badge-cancelada"],
  };
  const [text, cls] = labels[estado] || ["Període habitual", "badge-pendiente"];
  return `<span class="badge ${cls}">${esc(text)}</span>`;
}

function layout({ title, description = "", active = "", body, extraHead = "", dbMode = "" }) {
  const navItems = [
    { href: "/festes", label: "Festes", key: "festes" },
    { href: "/mapa", label: "Mapa", key: "mapa" },
    { href: "/sobre-sa-festa", label: "Sobre Sa Festa", key: "sobre" },
    { href: "/contacte", label: "Contacte", key: "contacte" },
  ];

  const navHtml = navItems
    .map(
      (n) =>
        `<a href="${n.href}"${active === n.key ? ' class="activo" aria-current="page"' : ""}>${esc(n.label)}</a>`
    )
    .join("\n                ");

  return `<!DOCTYPE html>
<html lang="ca">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${esc(title)} | Sa Festa</title>
    ${description ? `<meta name="description" content="${esc(description)}">` : ""}
    <link href="https://fonts.googleapis.com/css2?family=Fraunces:wght@400;500;600;700&amp;family=Inter:wght@400;500;600;700&amp;display=swap" rel="stylesheet">
    <link rel="stylesheet" href="/Estilos.css">
    <link rel="stylesheet" href="/app.css">
    ${extraHead}
</head>
<body id="inici">
    <header>
        <div class="cabecera contenedor">
            <a href="/festes"><img class="img-header" src="/imagenes/Safesta_letras.png" alt="Sa Festa" width="528" height="108"></a>
            <nav aria-label="Navegació principal">
                ${navHtml}
            </nav>
        </div>
    </header>

    <main class="contenedor">
        ${body}
    </main>

    <footer id="projecte">
        <div class="pie contenedor">
            <div class="footer-presentacion">
                <img class="img-footer" src="/imagenes/Safesta_siurell.png" alt="Sa Festa, festes i tradicions de Mallorca" width="1100" height="763">
                <p>Sa Festa reuneix en un sol lloc les festes, les fires i les tradicions dels pobles de Mallorca. És un projecte independent col·laboratiu entre ESDIB i Sant Josep Obrer (Grup 8).</p>
                ${dbMode ? `<span class="estado-db-pill">Origen de dades: ${esc(dbMode === "mongodb" ? "MongoDB (sa_festa)" : "Dataset JSON (mode demostració)")}</span>` : ""}
            </div>
            <div class="footer-columna">
                <h2>Explora</h2>
                <a href="/festes">Totes les festes</a>
                <a href="/mapa">Mapa de Mallorca</a>
                <a href="/sobre-sa-festa">Sobre Sa Festa</a>
                <a href="/contacte">Contacte</a>
            </div>
            <div class="footer-columna">
                <h2>API i dades</h2>
                <a href="/api/fiestas">API JSON · Festes</a>
                <a href="/api/municipios">API JSON · Municipis</a>
                <a href="/api/tipos">API JSON · Tipus</a>
                <a href="/api/health">Estat del servidor</a>
            </div>
        </div>
    </footer>
</body>
</html>`;
}

export function renderFestesMaster({ fiestas, tipos, municipios, filters, dbMode }) {
  const tipoMap = Object.fromEntries(tipos.map((t) => [t.slug, t.nombre]));
  const munMap = Object.fromEntries(municipios.map((m) => [m.slug, m.nombre]));

  const munOptions = municipios
    .map(
      (m) =>
        `<option value="${esc(m.slug)}"${filters.municipi === m.slug ? " selected" : ""}>${esc(m.nombre)}</option>`
    )
    .join("");

  const tipoOptions = tipos
    .map(
      (t) =>
        `<option value="${esc(t.slug)}"${filters.tipus === t.slug ? " selected" : ""}>${esc(t.nombre)}</option>`
    )
    .join("");

  const cardsHtml =
    fiestas.length === 0
      ? `<div class="sin-resultados">
            <h2>Cap festa trobada</h2>
            <p>Prova de llevar qualque filtre o cercar un altre poble o festa.</p>
            <a href="/festes" class="boton verde">Veure totes les festes</a>
         </div>`
      : `<div class="grid-festes">
            ${fiestas
              .map((f) => {
                const foto = resolvePhotoUrl(f.foto_url);
                const muns = f.municipios_slugs.map((s) => munMap[s] || s).join(" · ");
                const tipBadges = f.tipos_slugs
                  .map((s) => `<span class="badge">${esc(tipoMap[s] || s)}</span>`)
                  .join("");
                const fechaTexto = f.fecha_inicio
                  ? `${formatDateEs(f.fecha_inicio)}${f.fecha_fin && f.fecha_fin !== f.fecha_inicio ? " – " + formatDateEs(f.fecha_fin) : ""}`
                  : f.periodo_habitual;

                return `<article class="tarjeta-festa">
                    <a href="/festes/${esc(f.slug)}" class="tarjeta-img-wrap">
                        <img src="${esc(foto)}" alt="${esc(f.nombre)}" loading="lazy" onerror="this.onerror=null;this.src='/imagenes/imagen_soporte.jpg'">
                    </a>
                    <div class="tarjeta-cuerpo">
                        <div class="badges">
                            ${estadoBadge(f.estado)}
                            ${tipBadges}
                        </div>
                        <h2><a href="/festes/${esc(f.slug)}">${esc(f.nombre)}</a></h2>
                        <p class="tarjeta-meta"><strong>${esc(muns)}</strong></p>
                        <p class="tarjeta-meta">${esc(fechaTexto)}</p>
                        <div class="tarjeta-pie">
                            <a href="/festes/${esc(f.slug)}" class="boton verde">Veure la festa</a>
                        </div>
                    </div>
                </article>`;
              })
              .join("\n")}
        </div>`;

  const body = `
    <div class="intro-pagina">
        <h1>Festes de Mallorca</h1>
        <p>Cerca per nom, poble, tipus o estat. Les dates confirmades i els períodes habituals sempre es distingeixen.</p>
    </div>

    <form class="filtros" method="GET" action="/festes" role="search">
        <div class="filtros-grid">
            <div class="campo">
                <label for="cerca">Cerca</label>
                <div class="buscador">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                        <circle cx="11" cy="11" r="7"/>
                        <path d="m20 20-4-4"/>
                    </svg>
                    <input type="search" id="cerca" name="q" value="${esc(filters.q)}" placeholder="Cerca una festa o un poble">
                </div>
            </div>

            <div class="campo">
                <label for="municipi">Municipi</label>
                <select id="municipi" name="municipi">
                    <option value="">Tots els municipis (${municipios.length})</option>
                    ${munOptions}
                </select>
            </div>

            <div class="campo">
                <label for="tipus">Tipus de festa</label>
                <select id="tipus" name="tipus">
                    <option value="">Tots els tipus (${tipos.length})</option>
                    ${tipoOptions}
                </select>
            </div>

            <div class="campo">
                <label for="estat">Estat de data</label>
                <select id="estat" name="estat">
                    <option value="">Qualsevol estat</option>
                    <option value="confirmada"${filters.estat === "confirmada" ? " selected" : ""}>Data confirmada</option>
                    <option value="pendiente"${filters.estat === "pendiente" ? " selected" : ""}>Període habitual</option>
                    <option value="cancelada"${filters.estat === "cancelada" ? " selected" : ""}>Cancel·lada</option>
                </select>
            </div>
        </div>

        <div class="filtros-acciones">
            <button type="submit" class="boton rojo">Aplica els filtres</button>
            <a href="/festes" class="boton-secundario">Neteja filtres</a>
        </div>
    </form>

    <section class="resultados" aria-label="Llistat de festes">
        <div class="resultados-cabecera">
            <p class="total">${fiestas.length} ${fiestas.length === 1 ? "festa" : "festes"}</p>
            <form method="GET" action="/festes" class="ordenar">
                <input type="hidden" name="q" value="${esc(filters.q)}">
                <input type="hidden" name="municipi" value="${esc(filters.municipi)}">
                <input type="hidden" name="tipus" value="${esc(filters.tipus)}">
                <input type="hidden" name="estat" value="${esc(filters.estat)}">
                <label for="ordre">Ordena per</label>
                <select id="ordre" name="ordre" onchange="this.form.submit()">
                    <option value="nom"${filters.ordre !== "confirmades" ? " selected" : ""}>Nom (A-Z)</option>
                    <option value="confirmades"${filters.ordre === "confirmades" ? " selected" : ""}>Confirmades primer</option>
                </select>
            </form>
        </div>

        ${cardsHtml}
    </section>
  `;

  return layout({
    title: "Festes de Mallorca",
    description: "Troba festes, fires i tradicions dels pobles de Mallorca.",
    active: "festes",
    body,
    dbMode,
  });
}

export function renderFestaDetail({ fiesta, dbMode }) {
  const foto = resolvePhotoUrl(fiesta.foto_url);
  const tiposStr = fiesta.tipos_detalle.map((t) => t.nombre).join(" · ");
  const munsStr = fiesta.municipios_nombres.join(" · ");
  const paragraphs = (fiesta.descripcion || "")
    .split(/\n\n+/)
    .map((p) => `<p>${esc(p)}</p>`)
    .join("\n                ");

  const fechaConfirmada = fiesta.fecha_inicio
    ? `${formatDateEs(fiesta.fecha_inicio)}${fiesta.fecha_fin && fiesta.fecha_fin !== fiesta.fecha_inicio ? " – " + formatDateEs(fiesta.fecha_fin) : ""}`
    : null;

  const ubicacionesHtml = fiesta.ubicaciones_detalle
    .map((u) => {
      const gmaps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${u.latitud},${u.longitud}`)}`;
      const precTxt = u.precision === "lugar_concreto" ? "Lloc concret" : "Ubicació aproximada del municipi";
      return `<div class="ubicacion-item">
          <p><strong>${esc(u.nombre)}</strong></p>
          <p class="nota">${esc(u.municipio_nombre)} · ${esc(precTxt)}</p>
          <a class="boton verde" href="${gmaps}" target="_blank" rel="noopener noreferrer">Com arribar-hi (Google Maps)</a>
      </div>`;
    })
    .join("\n");

  const relatedHtml = fiesta.relacionadas.length
    ? `<section id="relacionades">
        <h2>Festes relacionades</h2>
        <div class="grid-festes">
            ${fiesta.relacionadas
              .map(
                (r) => `<article class="tarjeta-festa">
                <a href="/festes/${esc(r.slug)}" class="tarjeta-img-wrap">
                    <img src="${esc(resolvePhotoUrl(r.foto_url))}" alt="${esc(r.nombre)}" loading="lazy" onerror="this.onerror=null;this.src='/imagenes/imagen_soporte.jpg'">
                </a>
                <div class="tarjeta-cuerpo">
                    <h2><a href="/festes/${esc(r.slug)}">${esc(r.nombre)}</a></h2>
                    <p class="tarjeta-meta">${esc(r.periodo_habitual)}</p>
                    <div class="tarjeta-pie">
                        <a href="/festes/${esc(r.slug)}" class="boton verde">Veure la festa</a>
                    </div>
                </div>
            </article>`
              )
              .join("")}
        </div>
      </section>`
    : "";

  const mapPointsJson = JSON.stringify(
    fiesta.ubicaciones_detalle.map((u) => ({
      nombre: u.nombre,
      municipio: u.municipio_nombre,
      lat: u.latitud,
      lng: u.longitud,
      precision: u.precision === "lugar_concreto" ? "Lloc concret" : "Ubicació aproximada",
    }))
  );

  const extraHead = `
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" crossorigin="">
    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" crossorigin=""></script>
  `;

  const body = `
    <p class="ruta"><a href="/festes">Festes de Mallorca</a> / ${esc(munsStr)}</p>
    <h1>${esc(fiesta.nombre)}</h1>
    <p class="subtitulo">${esc(tiposStr)}</p>

    <div class="presentacion">
        <div class="imagen-festa">
            <img class="foto_festa" src="${esc(foto)}" alt="${esc(fiesta.nombre)}" onerror="this.onerror=null;this.src='/imagenes/imagen_soporte.jpg'">
            <p class="nota">${fiesta.foto_credito ? `Foto: ${esc(fiesta.foto_credito)} · Wikimedia Commons.` : "Il·lustració de suport de Sa Festa (sense fotografia verificada)."}</p>
        </div>

        <aside class="ficha">
            <p class="etiqueta">${esc(munsStr.toUpperCase())} · MALLORCA</p>
            <h2>La festa, d’un cop d’ull</h2>
            <p>${estadoBadge(fiesta.estado)}</p>
            <p><strong>Període habitual</strong><br>${esc(fiesta.periodo_habitual)}</p>
            ${fechaConfirmada ? `<p><strong>Dates confirmades</strong><br>${esc(fechaConfirmada)}</p>` : ""}
            ${fiesta.organizacion ? `<p><strong>Organització</strong><br>${esc(fiesta.organizacion)}</p>` : ""}
            ${fiesta.horarios_referencia ? `<p><strong>Horaris de referència</strong><br>${esc(fiesta.horarios_referencia)}</p>` : ""}
            ${fiesta.precio ? `<p><strong>Preu</strong><br>${esc(fiesta.precio)}</p>` : ""}
            <p class="nota">Darrera revisió: ${esc(formatDateEs(fiesta.fecha_revision) || "04/11/2026")}</p>
            <div class="botones">
                <a href="#ubicacion" class="boton verde">Veure ubicació i mapa</a>
                <a href="/festes" class="boton rojo">Tornar al llistat</a>
            </div>
        </aside>
    </div>

    <div class="informacion">
        <section id="tradicio">
            <h2>La tradició</h2>
            ${paragraphs}
        </section>

        <section id="ubicacion">
            <h2>Ubicació i com arribar-hi</h2>
            <div id="mapa-festa" class="mapa-contenedor" aria-label="Mapa de la festa"></div>
            <div class="lista-ubicaciones">
                ${ubicacionesHtml}
            </div>
        </section>
    </div>

    ${relatedHtml}

    <script>
      (function () {
        var pts = ${mapPointsJson};
        if (!pts.length || typeof L === "undefined") return;
        var map = L.map("mapa-festa").setView([pts[0].lat, pts[0].lng], pts.length > 1 ? 13 : 15);
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: "&copy; OpenStreetMap contributors"
        }).addTo(map);
        var bounds = [];
        pts.forEach(function (p) {
          L.marker([p.lat, p.lng]).addTo(map)
            .bindPopup("<strong>" + p.nombre + "</strong><br>" + p.municipio + " · " + p.precision);
          bounds.push([p.lat, p.lng]);
        });
        if (bounds.length > 1) map.fitBounds(bounds, { padding: [30, 30] });
      })();
    </script>
  `;

  return layout({
    title: fiesta.nombre,
    description: `${fiesta.nombre} (${munsStr}) · ${fiesta.periodo_habitual}`,
    active: "festes",
    body,
    extraHead,
    dbMode,
  });
}

export function renderMapaPage({ points, dbMode }) {
  const extraHead = `
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" crossorigin="">
    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" crossorigin=""></script>
  `;

  const pointsJson = JSON.stringify(points);

  const body = `
    <div class="intro-pagina">
        <h1>Mapa de festes de Mallorca</h1>
        <p>Explora els ${points.length} punts de celebració repartits per l’illa. Fes clic a qualsevol marcador per obrir la fitxa de la festa.</p>
    </div>

    <div id="mapa-global" class="mapa-contenedor mapa-grande" aria-label="Mapa de totes les festes de Mallorca"></div>

    <script>
      (function () {
        var pts = ${pointsJson};
        if (typeof L === "undefined") return;
        var map = L.map("mapa-global").setView([39.62, 2.98], 10);
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: "&copy; OpenStreetMap contributors"
        }).addTo(map);
        pts.forEach(function (p) {
          var prec = p.precision === "lugar_concreto" ? "Lloc concret" : "Ubicació aproximada";
          var html = "<strong><a href='/festes/" + p.fiesta_slug + "'>" + p.fiesta_nombre + "</a></strong>" +
            "<br>" + p.ubicacion + " (" + p.municipio + ")" +
            "<br><small>" + p.periodo_habitual + " · " + prec + "</small>";
          L.marker([p.latitud, p.longitud]).addTo(map).bindPopup(html);
        });
      })();
    </script>
  `;

  return layout({
    title: "Mapa de festes",
    description: "Mapa interactiu de les festes i tradicions de Mallorca.",
    active: "mapa",
    body,
    extraHead,
    dbMode,
  });
}

export function renderSobrePage({ dbMode }) {
  const body = `
    <div class="informacion">
        <section>
            <h1>Sobre Sa Festa</h1>
            <p>La informació sobre les festes de Mallorca està repartida entre webs municipals, programes en PDF, cartells i xarxes socials. Sa Festa la reuneix en un sol lloc perquè sigui fàcil consultar de què tracta cada festa, quan se celebra i com arribar-hi.</p>
            <p>Està pensada per a qui viu a l’illa i per a qui la visita amb interès per la seva cultura. Parlam de pobles, de ceràmica, de música i de tradicions: no és una web de turisme de festa ni ven paquets ni entrades.</p>
            <h2>Un projecte independent</h2>
            <p>Sa Festa no és l’agenda oficial de cap ajuntament ni de cap institució, i no té cap acord amb les entitats que organitzen les festes. Per això et recomanam comprovar sempre el programa oficial abans d’anar-hi.</p>
            <h2>Com comprovam la informació</h2>
            <ul>
                <li><strong>Data confirmada</strong> vol dir que una font oficial publicada indica les dates de celebració de la festa.</li>
                <li><strong>Període habitual</strong> indica quan se sol celebrar tradicionalment, de manera orientativa.</li>
                <li><strong>Sense informació publicada</strong> no vol dir que no existeixi: no inventam preus, horaris ni aforaments.</li>
                <li>Cada fitxa indica la data de la darrera revisió i els crèdits de la fotografia verificada (amb llicència lliure).</li>
            </ul>
        </section>
    </div>
  `;

  return layout({
    title: "Sobre Sa Festa",
    active: "sobre",
    body,
    dbMode,
  });
}

export function renderContactePage({ sent = false, dbMode }) {
  const body = `
    <div class="informacion">
        <section>
            <h1>Contacte</h1>
            <p>Escriu-nos si has vist una data incorrecta, si falta una festa del teu poble o si organitzes una celebració i vols que en revisem la informació.</p>
            <p>Si ens indiques la font (el programa o la web de l’organització), ens ajudes a comprovar-ho més aviat.</p>
            ${sent ? `<div class="aviso"><p><strong>Gràcies pel teu missatge!</strong> Hem rebut el teu suggeriment i el revisarem aviat.</p></div>` : ""}
            <form class="form-contacte" method="POST" action="/contacte">
                <div>
                    <label for="nom">Nom</label>
                    <input type="text" id="nom" name="nom" required placeholder="El teu nom">
                </div>
                <div>
                    <label for="correu">Correu electrònic</label>
                    <input type="email" id="correu" name="correu" required placeholder="nom@exemple.cat">
                </div>
                <div>
                    <label for="missatge">Missatge i font (enllaç o ajuntament)</label>
                    <textarea id="missatge" name="missatge" rows="4" required placeholder="Indica la festa, el poble i la font oficial..."></textarea>
                </div>
                <div>
                    <button type="submit" class="boton rojo">Envia el suggeriment</button>
                </div>
            </form>
        </section>
    </div>
  `;

  return layout({
    title: "Contacte",
    active: "contacte",
    body,
    dbMode,
  });
}

export function renderNotFound({ dbMode }) {
  const body = `
    <div class="sin-resultados">
        <h1>Pàgina no trobada (404)</h1>
        <p>No hem trobat aquesta festa o pàgina dins Sa Festa.</p>
        <a href="/festes" class="boton rojo">Tornar a les festes</a>
    </div>
  `;
  return layout({ title: "No trobada", body, dbMode });
}
