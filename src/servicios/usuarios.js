// Servicio compartido por la web y la API. No conoce req, res, EJS ni códigos HTTP:
// lanza errores con "codigo" y el controlador los traduce.
const bcrypt = require("bcryptjs");
const { Usuario } = require("../modelos/usuario");

const COSTO_BCRYPT = 12;
const MINIMO_CLAVE = 12; // caracteres
const MAXIMO_BYTES_CLAVE = 72; // bcrypt ignora lo que pasa de 72 bytes
const MAXIMO_EMAIL = 254;
const FORMATO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function crearError(mensaje, codigo, detalles = []) {
  const error = new Error(mensaje);
  error.codigo = codigo;
  error.detalles = detalles;
  return error;
}

// Solo id y email: nunca claveHash ni la clave.
function representarUsuario(documento) {
  return { id: documento._id.toString(), email: documento.email };
}

// Verifica los dos textos y normaliza SOLO el email (trim y minúsculas).
// La clave no se recorta ni se transforma. Devuelve { email, clave }.
function validarCredenciales(datos) {
  if (typeof datos !== "object" || datos === null || Array.isArray(datos)) {
    throw crearError("Los datos enviados no son válidos.", "DATOS_INVALIDOS", [
      "Enviá email y clave.",
    ]);
  }

  const errores = [];
  const { email, clave } = datos;
  let emailNormalizado = "";

  if (typeof email !== "string" || email.trim() === "") {
    errores.push("El email es obligatorio.");
  } else {
    emailNormalizado = email.trim().toLowerCase();

    if (
      emailNormalizado.length > MAXIMO_EMAIL ||
      !FORMATO_EMAIL.test(emailNormalizado)
    ) {
      errores.push("El email no tiene un formato válido.");
    }
  }

  if (typeof clave !== "string" || clave === "") {
    errores.push("La clave es obligatoria.");
  } else if (Array.from(clave).length < MINIMO_CLAVE) {
    errores.push(`La clave debe tener al menos ${MINIMO_CLAVE} caracteres.`);
  } else if (Buffer.byteLength(clave, "utf8") > MAXIMO_BYTES_CLAVE) {
    errores.push(`La clave admite como máximo ${MAXIMO_BYTES_CLAVE} bytes.`);
  }

  if (errores.length > 0) {
    throw crearError(
      "Los datos enviados no son válidos.",
      "DATOS_INVALIDOS",
      errores,
    );
  }

  return { email: emailNormalizado, clave };
}

function crearServicioUsuarios() {
  // Registro: valida, guarda el HASH (nunca la clave) y devuelve el usuario público.
  async function registrar(datos) {
    const { email, clave } = validarCredenciales(datos);
    const claveHash = await bcrypt.hash(clave, COSTO_BCRYPT);

    try {
      const documento = await Usuario.create({ email, claveHash });
      return representarUsuario(documento);
    } catch (error) {
      // 11000: el índice único rechazó el email repetido (también ante carreras).
      if (error.code === 11000) {
        throw crearError("Ese email ya está registrado.", "EMAIL_DUPLICADO");
      }
      throw error;
    }
  }

  // Login: busca por email, pide el hash y lo compara con bcrypt.compare.
  // No se genera un hash nuevo para comparar textos: cada hash lleva su propia sal.
  async function autenticar(datos) {
    const { email, clave } = validarCredenciales(datos);

    const documento = await Usuario.findOne({ email }).select("+claveHash");
    const coincide = documento
      ? await bcrypt.compare(clave, documento.claveHash)
      : false;

    // Mismo mensaje si el email no existe o la clave no coincide.
    if (!coincide) {
      throw crearError(
        "Email o clave incorrectos.",
        "CREDENCIALES_INCORRECTAS",
      );
    }

    return representarUsuario(documento);
  }

  return { registrar, autenticar };
}

module.exports = { crearServicioUsuarios };
