function errorConfiguracion(mensaje) {
  const error = new Error(mensaje);
  error.codigo = "CONFIGURACION";
  return error;
}

// Convierte y valida las variables de entorno. No crea Express ni imprime secretos.
function leerConfiguracion(entorno = process.env) {
  const puerto = Number(entorno.PORT ?? 3000);

  if (!Number.isInteger(puerto) || puerto < 1 || puerto > 65535) {
    throw errorConfiguracion(
      `PORT inválido ("${entorno.PORT}"): debe ser un entero entre 1 y 65535`,
    );
  }

  const esProduccion = entorno.NODE_ENV === "production";

  // Solo diferencia el formato de registro de Morgan.
  const formatoRegistro = esProduccion ? "combined" : "dev";

  // El secreto firma la cookie de sesión. Nunca se imprime ni tiene valor por defecto:
  // un secreto que cambia en cada arranque invalidaría todas las sesiones.
  const secretoSesion = entorno.SESSION_SECRET?.trim();

  if (!secretoSesion) {
    throw errorConfiguracion("Falta SESSION_SECRET en el entorno");
  }

  if (secretoSesion.length < 32) {
    throw errorConfiguracion(
      "SESSION_SECRET es demasiado corto: usar al menos 32 caracteres aleatorios",
    );
  }

  return { puerto, formatoRegistro, esProduccion, secretoSesion };
}

// Lee la URI de Atlas. Se lee al arrancar el servidor y en los programas de terminal:
// sin ella el servidor no arranca. Los mensajes nunca incluyen la URI.
function leerUriMongo(entorno = process.env) {
  const uri = entorno.MONGODB_URI?.trim();

  if (!uri) {
    throw errorConfiguracion("Falta MONGODB_URI en el entorno");
  }

  if (!uri.startsWith("mongodb://") && !uri.startsWith("mongodb+srv://")) {
    throw errorConfiguracion(
      "MONGODB_URI debe comenzar con mongodb:// o mongodb+srv://",
    );
  }

  return uri;
}

module.exports = { leerConfiguracion, leerUriMongo };
