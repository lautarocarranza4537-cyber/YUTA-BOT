// Registro de descargas activas para poder cancelarlas todas con
// *reload (pedido de Jonathan 2027-01-01): al recargar la sesión se
// cortan las descargas en curso y se descartan las que están en cola.
//
// Cada descarga registra su AbortController; cancelarTodasDescargas()
// los aborta todos y sube la generación, así las tareas encoladas de
// la generación anterior se descartan sin ejecutarse.

const activas = new Set();
let generacion = 0;

export function generacionDescargas() {
  return generacion;
}

export function descargasActivas() {
  return activas.size;
}

/** Registra un AbortController existente. Devuelve liberar(). */
export function registrarControladorDescarga(controller) {
  activas.add(controller);
  return () => { activas.delete(controller); };
}

/** Crea y registra un AbortController nuevo para una descarga. */
export function registrarDescarga() {
  const controller = new AbortController();
  const liberar = registrarControladorDescarga(controller);
  return { controller, signal: controller.signal, liberar };
}

/**
 * Cancela todas las descargas activas y descarta las encoladas.
 * Devuelve cuántas activas se cancelaron.
 */
export function cancelarTodasDescargas() {
  generacion += 1;
  let canceladas = 0;
  for (const controller of [...activas]) {
    try {
      const error = new Error('Descarga cancelada por reload.');
      error.canceladaPorReload = true;
      controller.abort(error);
      canceladas += 1;
    } catch {}
  }
  activas.clear();
  return canceladas;
}

export function esCancelacionReload(error) {
  return Boolean(error?.canceladaPorReload)
    || /cancelada por reload/i.test(String(error?.message || ''));
}
