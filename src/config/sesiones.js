// Sesiones del servidor: la cookie solo lleva un identificador firmado; los datos
// de la sesión viven en MongoDB (colección "sesiones"), no en la memoria de Node.
const session = require("express-session");
const MongoStore = require("connect-mongo");
const mongoose = require("mongoose");

// Nombre propio de esta práctica, distinto del de otros ejercicios.
const NOMBRE_COOKIE = "reservas.sid";
const DURACION_SESION_MS = 60 * 60 * 1000; // una hora

// Atributos de la cookie. Se reutilizan al borrarla en el logout: para que el
// navegador la elimine, path y demás atributos deben coincidir con los del alta.
// Secure solo en producción (HTTPS); en desarrollo local se usa HTTP.
function crearOpcionesCookie(esProduccion) {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: esProduccion,
    path: "/",
  };
}

// Reutiliza el cliente YA conectado de Mongoose: no abre otra conexión ni repite la URI.
// Debe llamarse después de conectarBaseDatos().
function crearAlmacenSesiones() {
  return MongoStore.create({
    client: mongoose.connection.getClient(),
    dbName: mongoose.connection.name,
    collectionName: "sesiones",
    ttl: DURACION_SESION_MS / 1000,
  });
}

function crearMiddlewareSesion({ secreto, almacen, esProduccion }) {
  return session({
    name: NOMBRE_COOKIE,
    secret: secreto,
    store: almacen,
    resave: false,
    // No se crea sesión (ni cookie) para quien nunca ingresó.
    saveUninitialized: false,
    cookie: {
      ...crearOpcionesCookie(esProduccion),
      maxAge: DURACION_SESION_MS,
    },
  });
}

module.exports = {
  NOMBRE_COOKIE,
  crearOpcionesCookie,
  crearAlmacenSesiones,
  crearMiddlewareSesion,
};
