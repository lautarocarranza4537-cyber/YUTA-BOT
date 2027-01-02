// Registro de descargas activas para poder cancelarlas todas con
// *reload (pedido de Jonathan 2027-01-01, reforzado 2027-01-02:
// "El reload no está cancelando las descargas trabadas").
//
// Antes solo se abortaban los AbortController registrados: si la
// descarga estaba trabada en un await que ignoraba la señal
// (búsqueda previa, info/banner, ffmpeg, stream que no emite, cola
// esperando a una activa colgada), reload no la cortaba y encima el
// fallback a SoundCloud arrancaba otra. Ahora:
// - cada descarga (en cola o activa) registra su controller al
//   encolar, con clave para no contar dos veces commands+api;
// - conCancelacionReload() corre contra la señal: rechaza al
//   instante aunque el trabajo de fondo ignore el abort;
// - los procesos hijos (ffmpeg/yt-dlp) registrados se matan;
// - la generación descarta lo encolado y el sock guardado impide
//   enviar/cachear algo de una descarga ya cancelada.

const activas = new Map(); // controller -> clave
const procesos = new Set();
let generacion = 0;
let secuencia = 0;

export function generacionDescargas() { return generacion; }
export function descargasActivas() {
  return new Set(activas.values()).size;
}
export function errorCancelacionReload() {
  const error = new Error('Descarga cancelada por reload.');
  error.canceladaPorReload = true;
  return error;
}
export function esCancelacionReload(error) {
  return Boolean(error?.canceladaPorReload)
    || /cancelada por reload/i.test(String(error?.message || ''));
}
export function registrarControladorDescarga(controller, clave) {
  activas.set(controller, clave || `descarga-${++secuencia}`);
  return () => { activas.delete(controller); };
}
export function registrarDescarga(clave) {
  const controller = new AbortController();
  const id = clave || `descarga-${Date.now()}-${++secuencia}`;
  const liberar = registrarControladorDescarga(controller, id);
  return { controller, signal: controller.signal, liberar, id };
}
/** Registra un proceso hijo para matarlo en reload. Devuelve liberar(). */
export function registrarProcesoDescarga(child) {
  if (!child) return () => {};
  procesos.add(child);
  const liberar = () => { procesos.delete(child); };
  child.once?.('close', liberar);
  child.once?.('error', liberar);
  return liberar;
}
/**
 * Corre `trabajo` (promesa o función) contra la señal de cancelación:
 * si reload aborta, rechaza YA con error de cancelación aunque el
 * trabajo ignore la señal y siga colgado en segundo plano.
 */
export function conCancelacionReload(trabajo, signal) {
  const promesa = Promise.resolve().then(
    () => (typeof trabajo === 'function' ? trabajo() : trabajo),
  );
  promesa.catch(() => {}); // el fondo no debe tirar unhandledRejection
  if (!signal) return promesa;
  if (signal.aborted) return Promise.reject(errorCancelacionReload());
  return Promise.race([
    promesa,
    new Promise((_, reject) => {
      signal.addEventListener('abort', () => reject(errorCancelacionReload()), { once: true });
    }),
  ]);
}
export function esperarConCancelacion(ms, signal) {
  return conCancelacionReload(
    new Promise((r) => { const t = setTimeout(r, ms); t.unref?.(); }),
    signal,
  );
}
export function cancelarTodasDescargas() {
  generacion += 1;
  const claves = new Set(activas.values());
  for (const controller of [...activas.keys()]) {
    try { controller.abort(errorCancelacionReload()); } catch {}
  }
  activas.clear();
  for (const child of [...procesos]) {
    try { child.kill('SIGKILL'); } catch {}
  }
  procesos.clear();
  return claves.size;
}
