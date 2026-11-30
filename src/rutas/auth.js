const express = require("express");

// Montado en /auth desde app.js.
function crearRouterAuth(controladorAuth) {
  const router = express.Router();

  router.get("/registro", controladorAuth.mostrarRegistro);
  router.post("/registro", controladorAuth.registrarWeb);
  router.get("/login", controladorAuth.mostrarLogin);
  router.post("/login", controladorAuth.ingresarWeb);
  // Cerrar sesión cambia estado: solo POST (un GET podría dispararse con un enlace).
  router.post("/salir", controladorAuth.salirWeb);

  return router;
}

module.exports = { crearRouterAuth };
