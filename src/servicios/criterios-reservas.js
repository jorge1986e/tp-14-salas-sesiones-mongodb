// Criterios de consulta compartidos por el sitio (GET /reservas) y la API
// (GET /api/reservas/consulta). Función pura: no conoce Express, EJS ni Mongo.
const CLAVES_PERMITIDAS = ["q", "sala", "orden", "pagina", "limite"];
const ORDENES_PERMITIDOS = ["estudiante", "personas-asc", "personas-desc"];
const MAXIMO_Q = 60;
const MAXIMO_SALA = 80;
const PAGINA_MAXIMA = 1000;
const LIMITE_MAXIMO = 20;
const LIMITE_PREDETERMINADO = 2;

function criterioInvalido(mensaje) {
  const error = new Error(mensaje);
  error.codigo = "CRITERIOS_INVALIDOS";
  return error;
}

// Un parámetro de texto: ausente o vacío = sin restricción. Un arreglo (parámetro
// repetido) o cualquier tipo no textual se rechaza.
function leerTextoOpcional(consulta, clave, maximo) {
  const valor = consulta[clave];

  if (valor === undefined) {
    return "";
  }

  if (typeof valor !== "string") {
    throw criterioInvalido(
      `El parámetro "${clave}" debe aparecer una sola vez.`,
    );
  }

  const texto = valor.trim();

  if (texto.length > maximo) {
    throw criterioInvalido(
      `El parámetro "${clave}" admite hasta ${maximo} caracteres.`,
    );
  }

  return texto;
}

// Entero con solo dígitos (rechaza "1.5", "1e1", "-1", "" y arreglos).
function leerEntero(consulta, clave, predeterminado, minimo, maximo) {
  const valor = consulta[clave];

  if (valor === undefined) {
    return predeterminado;
  }

  if (typeof valor !== "string" || !/^\d+$/.test(valor.trim())) {
    throw criterioInvalido(
      `El parámetro "${clave}" debe ser un entero entre ${minimo} y ${maximo}.`,
    );
  }

  const numero = Number(valor.trim());

  if (numero < minimo || numero > maximo) {
    throw criterioInvalido(
      `El parámetro "${clave}" debe ser un entero entre ${minimo} y ${maximo}.`,
    );
  }

  return numero;
}

// Recibe req.query y devuelve un objeto nuevo con solo los cinco criterios ya
// validados. Nunca devuelve ni reenvía req.query: Mongo no ve la URL.
function leerCriterios(consulta) {
  for (const clave of Object.keys(consulta)) {
    if (!CLAVES_PERMITIDAS.includes(clave)) {
      throw criterioInvalido(`Parámetro no permitido: "${clave}".`);
    }
  }

  const q = leerTextoOpcional(consulta, "q", MAXIMO_Q);
  const sala = leerTextoOpcional(consulta, "sala", MAXIMO_SALA);

  let orden = "estudiante";

  if (consulta.orden !== undefined) {
    // Un orden vacío es inválido: no equivale a "sin orden".
    if (
      typeof consulta.orden !== "string" ||
      !ORDENES_PERMITIDOS.includes(consulta.orden)
    ) {
      throw criterioInvalido(
        `El parámetro "orden" debe ser: ${ORDENES_PERMITIDOS.join(", ")}.`,
      );
    }
    orden = consulta.orden;
  }

  const pagina = leerEntero(consulta, "pagina", 1, 1, PAGINA_MAXIMA);
  const limite = leerEntero(
    consulta,
    "limite",
    LIMITE_PREDETERMINADO,
    1,
    LIMITE_MAXIMO,
  );

  return { q, sala, orden, pagina, limite };
}

module.exports = {
  leerCriterios,
  ORDENES_PERMITIDOS,
  LIMITE_PREDETERMINADO,
};
