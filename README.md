# Al Hookah Billelam · App del equipo

App web (un solo `index.html`) para el equipo de fútbol 7 **Al Hookah Billelam**:
próximo partido, convocatoria (máx. 12), partidos y clasificación, plantilla y estadísticas.

- **Datos del equipo** (calendario, plantilla, capitán, editores, campo): al principio del `<script>` de `index.html`.
- **Subir `APP_VERSION`** en cada cambio (los móviles se autoactualizan con ella).
- **Firebase:** pegar la configuración en `firebase-config.js`. Si está a `null`, funciona en modo prueba local.
- **Reglas:** `node tools/generar-reglas.mjs` regenera `firestore.rules` desde la plantilla y los editores de `index.html`.
  Hay que volver a publicarlas en Firebase cada vez que cambie la plantilla o los editores.
- `?prueba` en la URL muestra "Simular convocatoria abierta" (no pasárselo al equipo).

Escudo y equipación originales en `assets/`.
