const express = require("express");

// Montado en /api/auth desde app.js.
function crearRouterAuthApi(controladorAuth) {
  const router = express.Router();

  router.post("/registro", controladorAuth.registrarApi);
  router.post("/login", controladorAuth.ingresarApi);
  router.get("/sesion", controladorAuth.mostrarSesionApi);
  router.post("/salir", controladorAuth.salirApi);

  return router;
}

module.exports = { crearRouterAuthApi };
