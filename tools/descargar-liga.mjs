// Descarga las páginas de la liga y las guarda en liga/raw/ (para ver cómo están hechas).
import fs from 'node:fs';
const BASE = 'http://www.ligasfutbol7madrid.com';
const START = BASE + '/mod/soccer/situation.aspx?itm=15770';
fs.mkdirSync('liga/raw', { recursive: true });
const get = async url => {
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; equipo-futbol7-app)' } });
  const buf = Buffer.from(await r.arrayBuffer());
  return { status: r.status, type: r.headers.get('content-type'), buf };
};
const save = (name, x) => fs.writeFileSync('liga/raw/' + name, x.buf);
const log = [];
const s = await get(START); save('situation.html', s); log.push(`situation ${s.status} ${s.type} ${s.buf.length}`);
const html = s.buf.toString('latin1');
const links = [...new Set([...html.matchAll(/href\s*=\s*["']([^"']+)["']/gi)].map(m => m[1]))];
fs.writeFileSync('liga/raw/links.txt', links.join('\n'));
let i = 0;
for (const l of links.filter(l => /calend|jornada|round|clasif|classif/i.test(l)).slice(0, 6)) {
  const url = new URL(l.replace(/&amp;/g, '&'), START).href;
  try { const x = await get(url); save(`extra-${++i}.html`, x); log.push(`extra-${i} ${x.status} ${x.buf.length} ${url}`); }
  catch (e) { log.push(`error ${url} ${e.message}`); }
}
fs.writeFileSync('liga/raw/log.txt', log.join('\n'));
console.log(log.join('\n'));
