const express = require("express");

const { prepararAreaReservas } = require("../middleware/reservas");

// Caminos relativos: el router se monta en /reservas desde app.js.
// Públicas: GET de listado y detalle. Protegidas con exigirSesion (antes de
// validaciones y controladores): formularios de escritura y todos los POST.
function crearRouterReservas(
  controladorReservas,
  validarReserva,
  exigirSesion,
) {
  const router = express.Router();

  router.use(prepararAreaReservas);

  router.get("/", controladorReservas.listarReservas);
  // "/nueva" va antes de "/:id", si no Express la tomaría como un id.
  router.get("/nueva", exigirSesion, controladorReservas.mostrarNuevaReserva);

  // "/:id/editar" va antes de "/:id" (más específica). Solo reemplazo completo.
  router.get(
    "/:id/editar",
    exigirSesion,
    controladorReservas.mostrarEditarReserva,
  );
  router.post(
    "/:id/editar",
    exigirSesion,
    controladorReservas.guardarEdicionReserva,
  );

  // Cambio parcial (solo estado) y eliminación con confirmación.
  // El GET solo muestra; únicamente el POST escribe. Ambos requieren sesión.
  router.get(
    "/:id/estado",
    exigirSesion,
    controladorReservas.mostrarEstadoReserva,
  );
  router.post(
    "/:id/estado",
    exigirSesion,
    controladorReservas.guardarEstadoReserva,
  );

  router.get(
    "/:id/eliminar",
    exigirSesion,
    controladorReservas.mostrarConfirmacionEliminar,
  );
  router.post(
    "/:id/eliminar",
    exigirSesion,
    controladorReservas.eliminarReserva,
  );

  router.get("/:id", controladorReservas.mostrarDetalleReserva);
  router.post(
    "/",
    exigirSesion,
    validarReserva,
    controladorReservas.crearReserva,
  );

  return router;
}

module.exports = { crearRouterReservas };
