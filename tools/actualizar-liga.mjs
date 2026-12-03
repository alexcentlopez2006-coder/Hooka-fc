// Lee la página de la liga y guarda los marcadores en un JSON que lee la app.
// Uso: node tools/actualizar-liga.mjs <json-anterior> <json-salida> [html-local-para-pruebas]
import fs from 'node:fs';
const URL_LIGA = 'http://www.ligasfutbol7madrid.com/mod/soccer/situation.aspx?itm=15770';
const [, , prevPath, outPath, localHtml] = process.argv;

// Nombre en la web (sin tildes, en mayúsculas) → abreviatura de la app
const EQUIPOS = {
  'AL HOOKAH BILLELAM': 'ALA', 'LA TABERNA S23': 'TAB', 'LOS MANOLOS': 'LOS', 'LUKMI': 'LUK',
  'PAKETINAIKOS DERRADRIFT': 'PAK', 'PAQUETE DE DERRADRIFT': 'PAK', 'PINOS FC': 'PIN', 'SCHALKE TEINFLO': 'TEI',
  'SERES VIVOS': 'SER', 'VIVE OPTICA FC': 'VIV', 'INTEGRAL DE IMAGEN': 'INT', 'BRONSONS BOX CF': 'BRO',
  'ATLETICO DAGO': 'ATL', 'ASTON BIRRAS': 'AST', 'ALCOHOLCON': 'ALC', 'AL PALO MANOLO': 'ALP', 'LA MAFIA DEL BALON FC': 'MAF',
};
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()
  .replace(/&[a-z]+;|&#\d+;/gi, '').replace(/[.´'`’]/g, '').replace(/\s+/g, ' ').trim();
const equipo = (title, text) => EQUIPOS[norm(title || '')] || EQUIPOS[norm(text || '')] || (Object.values(EQUIPOS).includes(text) ? text : null);

const html = localHtml ? fs.readFileSync(localHtml, 'utf8')
  : await (await fetch(URL_LIGA, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; equipo-futbol7-app)' } })).text();

const encontrados = [], avisos = [];
// Trozos de página separados por cada título "Jornada N"
const partes = html.split(/>\s*Jornada\s+(\d+)\s*</);
for (let i = 1; i < partes.length; i += 2) {
  const j = Number(partes[i]);
  for (const fila of partes[i + 1].split(/<tr[\s>]/i).slice(1)) {
    const loc = fila.match(/_hlkLocal"[^>]*?(?:title="([^"]*)")?[^>]*>([^<]*)</);
    const vis = fila.match(/_hlkVisitante"[^>]*?(?:title="([^"]*)")?[^>]*>([^<]*)</);
    const mar = fila.match(/_lblMarcador"[^>]*>\s*(\d+)\s*-\s*(\d+)\s*</);
    if (!loc || !vis || !mar) continue;
    const L = equipo(loc[1], loc[2].trim()), V = equipo(vis[1], vis[2].trim());
    if (!L || !V) { avisos.push(`Equipo desconocido: ${loc[1] || loc[2]} / ${vis[1] || vis[2]}`); continue; }
    encontrados.push({ j, local: L, visitante: V, hg: Number(mar[1]), ag: Number(mar[2]) });
  }
}

let prev = {};
try { prev = JSON.parse(fs.readFileSync(prevPath, 'utf8')); } catch { /* primera vez */ }
const partidos = { ...(prev.partidos || {}) };
let nuevos = 0;
for (const p of encontrados) {
  const k = `J${p.j}:${p.local}-${p.visitante}`;
  const v = [p.hg, p.ag];
  if (JSON.stringify(partidos[k]) !== JSON.stringify(v)) nuevos++;
  partidos[k] = v;
}
const out = { fuente: URL_LIGA, partidos };
const cambios = JSON.stringify(prev.partidos || {}) !== JSON.stringify(partidos);
if (cambios || !prev.actualizado) out.actualizado = new Date().toISOString(); else out.actualizado = prev.actualizado;
fs.mkdirSync(outPath.replace(/\/[^/]*$/, '') || '.', { recursive: true });
const filas = Object.entries(partidos).sort(([a], [b]) => a.localeCompare(b, 'es', { numeric: true })).map(([k, v]) => `  ${JSON.stringify(k)}: [${v}]`);
fs.writeFileSync(outPath, `{\n "fuente": ${JSON.stringify(URL_LIGA)},\n "actualizado": ${JSON.stringify(out.actualizado)},\n "partidos": {\n${filas.join(',\n')}\n }\n}\n`);
console.log(`Marcadores leídos: ${encontrados.length} · nuevos o cambiados: ${nuevos} · total guardados: ${Object.keys(partidos).length}`);
avisos.forEach(a => console.log('AVISO', a));
if (!encontrados.length) { console.log('No se ha leído ningún marcador: puede que la web haya cambiado.'); }
