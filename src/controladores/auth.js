// Registro, ingreso y salida para el sitio y la API. Comparten servicioUsuarios.
const { NOMBRE_COOKIE, crearOpcionesCookie } = require("../config/sesiones");

const ESTADOS_ERROR = {
  DATOS_INVALIDOS: 400,
  CREDENCIALES_INCORRECTAS: 401,
  EMAIL_DUPLICADO: 409,
};

// Las APIs de sesión de express-session usan callbacks: se envuelven en promesas
// para esperar cada paso (en especial save) antes de responder.
function regenerarSesion(req) {
  return new Promise((resolver, rechazar) => {
    req.session.regenerate((error) => (error ? rechazar(error) : resolver()));
  });
}

function guardarSesion(req) {
  return new Promise((resolver, rechazar) => {
    req.session.save((error) => (error ? rechazar(error) : resolver()));
  });
}

function destruirSesion(req) {
  return new Promise((resolver, rechazar) => {
    req.session.destroy((error) => (error ? rechazar(error) : resolver()));
  });
}

// Ejecuta la operación del servicio. Si falla con un error conocido devuelve
// { estado, error }; cualquier otro error sigue al manejador general (500).
async function intentar(operacion) {
  try {
    return { usuario: await operacion() };
  } catch (error) {
    const estado = ESTADOS_ERROR[error.codigo];

    if (!estado) {
      throw error;
    }

    return { estado, error };
  }
}

function mensajesDe(error) {
  return error.codigo === "DATOS_INVALIDOS" ? error.detalles : [error.message];
}

// Solo se reenvía el email escrito al volver a mostrar un formulario; nunca la clave.
function emailRecibido(req) {
  return typeof req.body?.email === "string" ? req.body.email : "";
}

function crearControladorAuth(servicioUsuarios, { esProduccion }) {
  const opcionesCookie = crearOpcionesCookie(esProduccion);

  // Regenera el identificador (evita fijación de sesión), guarda el usuario
  // público y espera save: recién entonces la cookie sale con la respuesta.
  async function iniciarSesion(req, usuario) {
    await regenerarSesion(req);
    req.session.usuario = usuario;
    await guardarSesion(req);
  }

  // ---------- Sitio HTML ----------

  function mostrarRegistro(req, res) {
    res.render("auth/registro", {
      titulo: "Crear cuenta",
      valores: {},
      errores: [],
      confirmacion: null,
    });
  }

  async function registrarWeb(req, res) {
    const resultado = await intentar(() =>
      servicioUsuarios.registrar(req.body),
    );

    if (resultado.error) {
      return res.status(resultado.estado).render("auth/registro", {
        titulo: "Crear cuenta",
        valores: { email: emailRecibido(req) },
        errores: mensajesDe(resultado.error),
        confirmacion: null,
      });
    }

    // Registrar NO inicia sesión: hay que ingresar después.
    return res.status(201).render("auth/registro", {
      titulo: "Cuenta creada",
      valores: {},
      errores: [],
      confirmacion: resultado.usuario.email,
    });
  }

  function mostrarLogin(req, res) {
    if (req.session?.usuario) {
      return res.redirect(303, "/reservas");
    }

    return res.render("auth/login", {
      titulo: "Ingresar",
      valores: {},
      errores: [],
    });
  }

  async function ingresarWeb(req, res) {
    const resultado = await intentar(() =>
      servicioUsuarios.autenticar(req.body),
    );

    if (resultado.error) {
      return res.status(resultado.estado).render("auth/login", {
        titulo: "Ingresar",
        valores: { email: emailRecibido(req) },
        errores: mensajesDe(resultado.error),
      });
    }

    await iniciarSesion(req, resultado.usuario);

    // Destino fijo: no se acepta una URL de retorno arbitraria.
    return res.redirect(303, "/reservas");
  }

  async function salirWeb(req, res) {
    await destruirSesion(req);
    res.clearCookie(NOMBRE_COOKIE, opcionesCookie);
    return res.redirect(303, "/");
  }

  // ---------- API JSON ----------

  async function registrarApi(req, res) {
    const resultado = await intentar(() =>
      servicioUsuarios.registrar(req.body),
    );

    if (resultado.error) {
      return res.status(resultado.estado).json({
        error: resultado.error.message,
        detalles:
          resultado.error.codigo === "DATOS_INVALIDOS"
            ? resultado.error.detalles
            : [],
      });
    }

    return res.status(201).json(resultado.usuario);
  }

  async function ingresarApi(req, res) {
    const resultado = await intentar(() =>
      servicioUsuarios.autenticar(req.body),
    );

    if (resultado.error) {
      return res.status(resultado.estado).json({
        error: resultado.error.message,
        detalles:
          resultado.error.codigo === "DATOS_INVALIDOS"
            ? resultado.error.detalles
            : [],
      });
    }

    await iniciarSesion(req, resultado.usuario);

    return res.status(200).json(resultado.usuario);
  }

  function mostrarSesionApi(req, res) {
    if (!req.session?.usuario) {
      return res.status(401).json({ error: "No hay una sesión iniciada." });
    }

    return res.status(200).json(req.session.usuario);
  }

  async function salirApi(req, res) {
    await destruirSesion(req);
    res.clearCookie(NOMBRE_COOKIE, opcionesCookie);
    return res.status(204).end();
  }

  return {
    mostrarRegistro,
    registrarWeb,
    mostrarLogin,
    ingresarWeb,
    salirWeb,
    registrarApi,
    ingresarApi,
    mostrarSesionApi,
    salirApi,
  };
}

module.exports = { crearControladorAuth };
