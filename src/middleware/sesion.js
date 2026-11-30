// Comparten el usuario de la sesión con las vistas y protegen las escrituras.

// Después de cargar la sesión: deja el usuario público (o null) disponible en
// todas las vistas como "usuario".
function exponerUsuario(req, res, next) {
  res.locals.usuario = req.session?.usuario ?? null;
  next();
}

// Se usa dentro de routers montados: baseUrl conserva el prefijo (/api/...).
function esSolicitudApi(req) {
  return req.baseUrl === "/api" || req.baseUrl.startsWith("/api/");
}

// Va ANTES de validaciones y controladores. Sin sesión no se ejecuta nada más:
// API -> 401 JSON; web -> 303 a /auth/login (sin volver a enviar un POST pendiente).
function exigirSesion(req, res, next) {
  if (req.session?.usuario) {
    return next();
  }

  if (esSolicitudApi(req)) {
    return res
      .status(401)
      .json({ error: "Necesitás iniciar sesión para hacer esta operación." });
  }

  return res.redirect(303, "/auth/login");
}

module.exports = { exponerUsuario, exigirSesion };
