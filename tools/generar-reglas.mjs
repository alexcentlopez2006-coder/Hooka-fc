// Genera firestore.rules a partir de PLAYERS, EDITORES, MAX_CONV y DOMINIO de index.html.
// Uso: node tools/generar-reglas.mjs
import fs from 'node:fs';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const pick = (re, what) => { const m = html.match(re); if (!m) throw new Error('No encuentro ' + what); return m[1]; };
const slug = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const players = [...pick(/const PLAYERS = \[([\s\S]*?)\n\];/, 'PLAYERS').matchAll(/name:\s*'([^']+)'/g)].map(m => slug(m[1]));
const editores = [...pick(/const EDITORES = \[([^\]]*)\]/, 'EDITORES').matchAll(/'([^']+)'/g)].map(m => m[1]);
const max = pick(/const MAX_CONV = (\d+)/, 'MAX_CONV');
const dominio = pick(/const DOMINIO = '([^']+)'/, 'DOMINIO');
const CALENDAR = new Function(pick(/(const CALENDAR = \{[\s\S]*?\n\};)/, 'CALENDAR') + '\nreturn CALENDAR;')();
const maxPartidos = Math.max(...Object.values(CALENDAR).map(j => j[1].length));
for (const e of editores) if (!players.includes(e)) throw new Error('Editor que no está en la plantilla: ' + e);
const q = a => a.map(x => `'${x}'`).join(', ');
const rules = `rules_version = '2';
// GENERADO con: node tools/generar-reglas.mjs  (no editar a mano)
service cloud.firestore {
  match /databases/{database}/documents {
    function me() { return request.auth.token.email.split('@')[0]; }
    function plantilla() { return [${q(players)}]; }
    function logueado() {
      return request.auth != null && request.auth.token.email != null
        && request.auth.token.email.matches('^[a-z0-9-]+@jugadores[.]${dominio}[.]app$')
        && me() in plantilla();
    }
    function capitan() { return logueado() && me() in [${q(editores)}]; }
    function formaValida(d) {
      return d.keys().hasOnly(['si','no','actualizado']) && d.si is list && d.no is list
        && d.si.size() <= ${max} && d.si.toSet().intersection(d.no.toSet()).size() == 0;
    }
    function soloMiVoto(antes, despues) {
      return despues.si.toSet().difference(antes.si.toSet()).hasOnly([me()])
        && antes.si.toSet().difference(despues.si.toSet()).hasOnly([me()])
        && despues.no.toSet().difference(antes.no.toSet()).hasOnly([me()])
        && antes.no.toSet().difference(despues.no.toSet()).hasOnly([me()]);
    }
    function entero(x) { return x is int && x >= -500 && x <= 500; }
    match /convocatorias/{jornada} {
      allow read: if true;
      allow create: if logueado() && jornada.matches('J[0-9]{1,2}') && formaValida(request.resource.data)
        && request.resource.data.si.toSet().union(request.resource.data.no.toSet()).hasOnly([me()]);
      allow update: if logueado() && formaValida(request.resource.data)
        && soloMiVoto(resource.data, request.resource.data);
      allow delete: if false;
    }
    match /registrados/{jugador} {
      allow read: if true;
      allow create: if logueado() && me() == jugador && request.resource.data.keys().hasOnly(['desde']);
      allow update, delete: if false;
    }
    match /codigos/{jugador} {
      allow read: if false;
      allow create: if logueado() && me() == jugador
        && request.resource.data.keys().hasOnly(['codigo','desde'])
        && request.resource.data.codigo is string && request.resource.data.codigo.matches('^[0-9]{3,6}$');
      allow update, delete: if false;
    }
    match /resultados/{partido} {
      allow read: if true;
      allow create, update: if capitan() && partido.matches('J[0-9]{1,2}_[0-${Math.max(0, maxPartidos - 1)}]')
        && request.resource.data.keys().hasOnly(['hg','ag','goles','por','actualizado'])
        && request.resource.data.hg is int && request.resource.data.hg >= 0 && request.resource.data.hg <= 30
        && request.resource.data.ag is int && request.resource.data.ag >= 0 && request.resource.data.ag <= 30
        && request.resource.data.goles is list && request.resource.data.goles.size() <= 30
        && request.resource.data.por == me();
      allow delete: if capitan();
    }
    match /ajustes/{jugador} {
      allow read: if true;
      allow create, update: if capitan() && jugador in plantilla()
        && request.resource.data.keys().hasOnly(['pj','g','a','cs','por','actualizado'])
        && entero(request.resource.data.pj) && entero(request.resource.data.g)
        && entero(request.resource.data.a) && entero(request.resource.data.cs)
        && request.resource.data.por == me();
      allow delete: if capitan();
    }
    function votoMvpValido(d) {
      return d.keys().hasOnly(['votos','actualizado']) && d.votos is map
        && d.votos[me()] in plantilla() && d.votos[me()] != me();
    }
    match /mvp/{jornada} {
      allow read: if true;
      allow create: if logueado() && jornada.matches('J[0-9]{1,2}') && votoMvpValido(request.resource.data)
        && request.resource.data.votos.keys().hasOnly([me()]);
      allow update: if logueado() && votoMvpValido(request.resource.data)
        && request.resource.data.votos.diff(resource.data.votos).affectedKeys().hasOnly([me()]);
      allow delete: if false;
    }
    match /{document=**} { allow read, write: if false; }
  }
}
`;
if (maxPartidos > 10) throw new Error('Más de 10 partidos por jornada: ajusta la regla de resultados');
fs.writeFileSync(new URL('../firestore.rules', import.meta.url), rules);
console.log(`firestore.rules: ${players.length} jugadores, editores ${editores.join(', ')}, máx ${maxPartidos} partidos/jornada`);
