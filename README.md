# Trabajo práctico 14 - Reservas con autenticación y sesiones

Reservas de salas de estudio (Express 5 + EJS) con MongoDB Atlas y Mongoose. Continúa el TP 13 (búsqueda por estudiante, filtro por sala, orden y paginación, CRUD web y API) y agrega **registro de usuarios, inicio y cierre de sesión, sesiones persistentes en MongoDB y protección de todas las escrituras** en la web y en la API.

- **Públicas:** `GET /reservas`, `GET /reservas/:id`, `GET /api/reservas`, `GET /api/reservas/consulta`, `GET /api/reservas/:id`, `GET /estado`.
- **Protegidas (requieren sesión):** `POST/PUT/PATCH/DELETE /api/reservas...` y, en la web, los formularios de alta, edición, estado y eliminación (los `GET` que los muestran y todos sus `POST`).
- Cualquier usuario autenticado puede escribir. Propiedad de recursos, CSRF y límite de intentos quedan para la unidad 15.

## 1. Origen de la copia

Copia de `tp-13-salas-consultas-web-mongodb` renombrada `tp-14-salas-sesiones-mongodb`, sin `.git`, `node_modules` ni `.env`. Se conservaron campos, reglas, rutas, vistas, consultas, scripts, host/opciones de conexión y la solución DNS. Se agregaron `bcryptjs` 3.0.3, `express-session` 1.18.2 y `connect-mongo` 5.1.0. Base nueva: `reservas_salas_u14` (la de la unidad 13 no se toca).

## 2. Instalación, variables e inicio

1. Atlas Free, base `reservas_salas_u14` (colecciones `reservas`, `usuarios` y `sesiones`).
2. Instalar y preparar el entorno:

```
npm ci
cp .env.example .env
```

3. Generar un secreto aleatorio y pegarlo en `.env` (solo ahí, nunca en el repositorio):

```
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

4. Completar `.env`:

| Variable | Contenido |
| --- | --- |
| `PORT` | Puerto local (3000) |
| `NODE_ENV` | `development` en local (HTTP). Con `production` la cookie pasa a `Secure` y se confía en el primer proxy |
| `MONGODB_URI` | URI de Atlas; reemplazar `USUARIO`, `CLAVE` y `HOST`, con base `reservas_salas_u14` |
| `SESSION_SECRET` | Texto aleatorio de 32 caracteres o más. **Debe mantenerse estable entre reinicios**: si cambia, las cookies existentes dejan de ser válidas |

5. Verificar e iniciar:

```
npm run check
npm run comprobar
npm run start:local
```

El servidor no arranca si falta `SESSION_SECRET` o `MONGODB_URI`; los mensajes nunca imprimen sus valores.

## 3. Archivos nuevos o modificados

```
src/modelos/usuario.js           # NUEVO: email único, claveHash con select:false, colección usuarios
src/servicios/usuarios.js        # NUEVO: registrar y autenticar (compartido web/API, bcryptjs)
src/config/sesiones.js           # NUEVO: cookie reservas.sid, almacén connect-mongo (colección sesiones)
src/middleware/sesion.js         # NUEVO: exponerUsuario y exigirSesion
src/controladores/auth.js        # NUEVO: registro, login, sesión y salida (web y API)
src/rutas/auth.js                # NUEVO: /auth/registro, /auth/login, /auth/salir
src/rutas/auth-api.js            # NUEVO: /api/auth/registro, login, sesion, salir
src/rutas/reservas.js            # exigirSesion en formularios y POST de escritura
src/rutas/reservas-api.js        # exigirSesion en POST, PUT, PATCH y DELETE
src/app.js, src/index.js         # sesión tras los parsers; Usuario.init() antes de escuchar
src/config/entorno.js            # SESSION_SECRET obligatorio
views/auth/*.ejs                 # NUEVO: registro y login
views/partials/encabezado.ejs    # email + Salir, o Ingresar y Crear cuenta
views/reservas/*.ejs, inicio.ejs # acciones de escritura solo con sesión
.env.example                     # NUEVO
```

## 4. Rutas

| Función | Web | API |
| --- | --- | --- |
| Registro | `GET` y `POST /auth/registro` | `POST /api/auth/registro` |
| Login | `GET` y `POST /auth/login` | `POST /api/auth/login` |
| Estado de sesión | Email y acciones en el encabezado | `GET /api/auth/sesion` |
| Logout | `POST /auth/salir` | `POST /api/auth/salir` |
| Consultas públicas | `GET /reservas` con criterios | `GET /api/reservas/consulta` con criterios |
| Escrituras protegidas | Formularios `POST` existentes (y sus `GET`) | `POST`, `PUT`, `PATCH`, `DELETE` existentes |

## 5. Cuentas y sesiones: reglas

**Registro** (`servicios/usuarios.js`, compartido por web y API): `email` y `clave` deben ser texto. Solo el email se normaliza (`trim` y minúsculas). La clave exige mínimo 12 caracteres y máximo 72 bytes (límite de bcrypt) y no se recorta. Se guarda `bcrypt.hash` de la clave (costo 12). Se devuelve solo `{ id, email }`.

| Caso | API | Web |
| --- | --- | --- |
| Registro correcto | 201 `{ id, email }` | 201, confirmación (sin mostrar la clave) |
| Datos inválidos | 400 | 400, formulario con errores |
| Email repetido (índice único) | 409 | 409, formulario con error |

Registrar **no** inicia sesión.

**Login:** `autenticar` busca por email, pide `claveHash` (`select("+claveHash")`) y usa `bcrypt.compare`. Formato inválido: 400. Email inexistente o clave incorrecta: **401 con el mismo mensaje genérico** ("Email o clave incorrectos."). Si coincide: se **regenera** la sesión, se guarda el usuario público (`id`, `email`), se espera `save` y recién ahí se responde (API 200 con el usuario; web 303 a `/reservas`, destino fijo, sin URL de retorno).

**Cookie** `reservas.sid`: `HttpOnly`, `SameSite=Lax`, duración 1 hora, `Secure` solo con `NODE_ENV=production`. Las sesiones se guardan en la colección `sesiones` usando el cliente ya conectado de Mongoose (no hay `MemoryStore` ni segunda conexión).

**Sesión del usuario:** `GET /api/auth/sesion` responde 200 con `{ id, email }` o 401. Las vistas reciben `usuario` en `res.locals` después de cargar la sesión.

**Logout:** `POST`; se destruye la sesión del servidor y se borra la cookie. API 204 sin cuerpo; web 303 a `/`. La cuenta sigue existiendo.

**Protección:** `exigirSesion` va antes de validaciones y controladores. Sin sesión: API 401 JSON; web 303 a `/auth/login` sin ejecutar la operación. Después de ingresar hay que volver a enviar el formulario (no se reenvía un POST pendiente). Ocultar enlaces es solo comodidad: la protección real es el middleware.

## 6. Datos de práctica

Si la base está vacía: registrar una cuenta en `/auth/registro`, ingresar y crear **desde el formulario** (`/reservas/nueva`) al menos dos reservas ficticias con valores válidos del TP 13 (por ejemplo Ana Alba, `ana.alba@example.com`, Sala Norte, 2026-11-18, Mañana, 2 personas). Conservar una y usar otra para probar la eliminación. No hay carga automática ni se vacía ninguna colección.

IDs registrados: _completar tras crear los datos_.

## 7. Matriz de comprobaciones

Postman: colección "TP 14", `http://localhost:3000`, Authorization: No Auth (sin Bearer ni credenciales en Params). Cuenta ficticia: `estudiante@example.com` / `Aula-14-clave-demo`. Completar la columna "Observado" al probar (sin cookies, hashes ni secretos).

| # | Interfaz | Acción | Esperado | Observado |
| --- | --- | --- | --- | --- |
| 1 | API | `POST /api/auth/registro` con el JSON de arriba | 201 `{ id, email }`, sin clave ni hash | |
| 2 | API | Repetir el registro | 409 | |
| 3 | API | Registro con email inválido o clave de menos de 12 caracteres | 400 | |
| 4 | API | `POST /api/auth/login` | 200 y cookie `reservas.sid` | |
| 5 | API | `POST /api/auth/login` con clave incorrecta / email inexistente | 401 con el mismo mensaje | |
| 6 | API | `GET /api/auth/sesion` con cookie | 200 `{ id, email }` | |
| 7 | API | Crear reserva válida (JSON del TP 13); guardar ID | 201 | |
| 8 | API/Web | Cambio permitido por API (PATCH) y verlo en la web; cambio por web y verlo en API | Mismo dato en ambas | |
| 9 | API | `POST /api/auth/salir`; luego `GET /api/auth/sesion` | 204; luego 401 | |
| 10 | API | `POST`, `PUT`, `PATCH`, `DELETE` de reservas sin cookie | 401 en JSON, datos intactos | |
| 11 | API | Volver a leer la reserva | Sin cambios | |
| 12 | API | Ingresar de nuevo; datos inválidos; ID válido inexistente | 400; 404 (la sesión no evita validaciones) | |
| 13 | Web | Registrar otra cuenta, ingresar | Confirmación sin iniciar sesión; luego email y acciones en el encabezado | |
| 14 | Web | Sin sesión, abrir `/reservas/nueva`, `/reservas/:id/editar`, `/estado`, `/eliminar` | 303 a `/auth/login` | |
| 15 | Web | Postman `x-www-form-urlencoded` a los POST de escritura, sin seguir redirecciones | 303 a `/auth/login`, sin modificación | |
| 16 | Web | Con sesión: crear, editar, cambiar estado y eliminar una reserva desechable (con confirmación); revisar en API | Operaciones correctas; mismos datos en API | |
| 17 | Web | Sin sesión: buscar, filtrar y paginar | Funciona (público) | |
| 18 | Web | Salir con el botón del encabezado | 303; enlaces de ingreso otra vez | |
| 19 | Ambas | Reiniciar Node (mismo secreto y base) con una sesión vigente | La sesión sigue activa | |
| 20 | Ambas | Salir y repetir una escritura con la cookie vieja | Rechazada (401 / 303): el logout la invalidó | |

## 8. Preguntas de comprensión

**¿Qué se guarda en `usuarios` y en `sesiones`?** En `usuarios` se guarda el email (único) y el `claveHash`, que es el resultado de bcrypt; la clave real nunca se guarda. En `sesiones` se guarda, por cada ingreso, un identificador, la fecha de vencimiento y los datos de esa sesión (el `id` y el email del usuario).

**¿Por qué no comparamos dos hashes nuevos?** Porque bcrypt agrega una sal aleatoria en cada hash, así que la misma clave da hashes distintos cada vez y compararlos nunca coincidiría. `bcrypt.compare` toma el hash guardado, de ahí extrae la sal y el costo, vuelve a calcular con la clave escrita y compara el resultado.

**¿Qué envía la cookie?** Solo el identificador de la sesión (firmado con `SESSION_SECRET`), no el email ni la clave. El navegador lo manda en cada solicitud y el servidor busca con él los datos en MongoDB.

**¿Por qué registrar no inicia sesión?** Registrar y autenticar son dos pasos distintos: crear una cuenta no demuestra que quien la usa conoce la clave de forma verificada por login. Además así hay un único punto donde se crea la sesión (el login), con su regeneración del identificador.

**¿Qué se invalida al salir?** Se borra de MongoDB la sesión de ese navegador o cliente y se pide al navegador borrar la cookie. Aunque alguien conserve la cookie vieja, su identificador ya no existe en el servidor. La cuenta y las sesiones de otros dispositivos no se tocan.

**¿Por qué navegador y Postman tienen estados diferentes?** Cada uno guarda sus propias cookies. Ingresar en Postman crea una cookie en Postman; el navegador no la tiene, y viceversa.

## 9. Calidad y seguridad

`npm run format` y `npm run check`. No se entregan `.env`, URI, secretos, cookies, hashes ni `node_modules`. Los diagnósticos no imprimen la URI ni el secreto. Los errores de login no distinguen entre email inexistente y clave incorrecta.

## 10. Contrato de consulta

`GET /reservas` y `GET /api/reservas/consulta` aceptan **solo** estos parámetros, todos opcionales:

| Criterio | Regla | Predeterminado |
| --- | --- | --- |
| `q` | Fragmento literal del estudiante; `trim`; vacío = todos; máx. 60 caracteres; ignora mayúsculas, **no** tildes | todos |
| `sala` | Igualdad exacta tras `trim`; vacío = todas; máx. 80 caracteres | todas |
| `orden` | `estudiante`, `personas-asc` o `personas-desc`; desempate por `_id`. Vacío es inválido | `estudiante` |
| `pagina` | Entero de 1 a 1000 (solo dígitos) | `1` |
| `limite` | Entero de 1 a 20 | `2` |

Se rechazan (400) parámetros repetidos, valores no textuales, claves desconocidas (también `q[$ne]` o `__proto__`) y valores fuera de regla.

**Respuesta de la API (200):**

```json
{ "datos": [ { "id": "…", "estudiante": "…", "email": "…", "sala": "…", "fecha": "…", "turno": "…", "personas": 1, "estado": "pendiente" } ],
  "pagina": 1, "limite": 2, "total": 6, "paginas": 3 }
```

`total` cuenta todas las coincidencias (no `datos.length`) y `paginas = Math.ceil(total / limite)`. Sin coincidencias: `datos: []`, `total: 0`, `paginas: 0`. Una página válida fuera del resultado también es **200** con `datos` vacío, no 404. `GET /api/reservas/:id` no cambió.

**Errores:** API 400 `{ "error": "…", "campos": [] }`; sitio 400 HTML con la vista general de error, mensaje seguro (no repite el valor recibido) y enlace al listado.

### Cómo se arma la consulta (en el servidor)

1. `leerCriterios(req.query)` devuelve un objeto nuevo con los cinco criterios validados. `req.query` nunca llega a MongoDB.
2. Filtro: `q` -> `estudiante: new RegExp(textoEscapado, "i")`; `sala` -> igualdad exacta. Se combinan (AND).
3. Los signos de `q` (`+ [ . * ( ) ? ^ $ { } | \`) se escapan: son texto literal. `q=[` o `q=.*` dan 0 coincidencias y no error.
4. Orden: lista cerrada que se traduce a `{ estudiante: 1, _id: 1 }`, `{ personas: 1, _id: 1 }` o `{ personas: -1, _id: 1 }`.
5. `countDocuments(filtro)` y luego `find(filtro).sort().skip((pagina - 1) * limite).limit(limite)` con el **mismo** filtro.

### Búsqueda frente a filtro

El **filtro** de `sala` es igualdad exacta: `Sala Nor` no devuelve `Sala Norte`. La **búsqueda** de `q` es por fragmento: `ana` encuentra `Ana Alba` y `Ana Berta`. Un filtro exacto no reemplaza la búsqueda: son dos reglas distintas que se combinan.

### Sitio web

Formulario GET con `q`, `sala` (con sugerencias de las salas permitidas, pero acepta cualquier texto), `orden` y `limite`; botón **Buscar** y enlace **Limpiar** (`/reservas`, sin criterios y límite 2). El formulario no envía `pagina`: cada envío vuelve a la página 1. **Anterior** / **Siguiente** conservan `q`, `sala`, `orden` y `limite` con `URLSearchParams` y solo aparecen cuando corresponden. Con `total` 0 se muestra "No hay coincidencias"; si `total` > 0 pero la página está vacía, se informa que está fuera de resultados y se ofrece la primera página con los mismos criterios.

### Cambio de contrato entre pasos

El Paso 1 (buscar, filtrar y ordenar) devolvía un arreglo; al completar el Paso 2 `buscar` devuelve el objeto final `{ datos, pagina, limite, total, paginas }`. El controlador web entrega `resultado.datos` a las tarjetas y los metadatos a la vista; la API devuelve el objeto completo.

## 11. Heredado: cambio de estado y eliminación web (TP 12; ahora requiere sesión)

### Rutas

| Método | Ruta | Resultado |
| --- | --- | --- |
| GET | `/reservas/:id/estado` | Select con el estado actual (200) |
| POST | `/reservas/:id/estado` | Cambia solo `estado` con `servicio.actualizar` y responde **303** a `/reservas/:id` |
| GET | `/reservas/:id/eliminar` | Pantalla de confirmación (200). Solo lee: no elimina |
| POST | `/reservas/:id/eliminar` | Elimina con `servicio.eliminar` y responde **303** a `/reservas` |

### Campos admitidos

- **Estado (web):** un único campo de texto `estado` con `pendiente` o `confirmada`. Se rechazan (400 HTML) vacío, valores inventados, campos extra (por ejemplo `personas=5`), `estado` repetido y cuerpo vacío.
- **Eliminar (web):** solamente `confirmar=si`. Ausente, distinto de `si`, repetido o con campos extra: 400 HTML y el documento queda intacto.

Los seis campos `estudiante`, `email`, `sala`, `fecha`, `turno`, `personas` y el ID se conservan al cambiar el estado: se llama a `actualizar(id, { estado })`, nunca a `reemplazar` ni se envían campos vacíos.

**Destino del 303 del estado:** el detalle `/reservas/:id`. **Destino del 303 de eliminar:** el listado `/reservas` (no el detalle, que ya no existe).

**Cancelar** (en ambas pantallas) es un enlace de lectura al detalle: no escribe nada.

### Errores

| Caso | Respuesta |
| --- | --- |
| ID con formato inválido (GET o POST) | 400 HTML |
| ID válido que no existe (GET o POST), incluso al repetir una eliminación | 404 HTML |
| Estado inválido, vacío, extra o repetido | 400, vista `estado` con explicación, id y valor recibido; documento intacto |
| Mongoose rechaza el guardado del estado | El manejador general vuelve a `estado` (400) con `res.locals.cambioEstado`, antes de la rama de creación |
| Eliminar sin `confirmar=si` | 400 y no se elimina |
| Reserva eliminada mientras el formulario estaba abierto | 404; no se recrea (`upsert: false` y `deleteOne`) |

### Diferencia entre POST web y PATCH/DELETE de la API

| | Web | API |
| --- | --- | --- |
| Cambiar estado | `POST /reservas/:id/estado` (formulario `x-www-form-urlencoded`, solo `estado`) | `PATCH /api/reservas/:id` (JSON, `personas` y/o `estado`) |
| Eliminar | `POST /reservas/:id/eliminar` (`confirmar=si`) | `DELETE /api/reservas/:id` (sin cuerpo) |
| Éxito | 303 con `Location` (a `/reservas/:id` o `/reservas`) | 200 con JSON / 204 sin cuerpo |
| Error | HTML: 400 y 404 | JSON: 400 y 404 |

Los navegadores solo envían GET y POST en formularios, por eso la web usa POST. La API no se redefine: PATCH mantiene `personas` y `estado` (personas entero de 1 a 6). El `confirmar=si` oculto evita errores accidentales, pero **no protege contra CSRF**: CSRF y límites de intentos se incorporan en la unidad 15.

## 12. Heredado: edición web por reemplazo completo (TP 11; ahora requiere sesión)

| Método | Ruta | Resultado |
| --- | --- | --- |
| GET | `/reservas/:id/editar` | Formulario con los siete campos precargados (200) |
| POST | `/reservas/:id/editar` | Reemplaza el documento y responde **303** a `/reservas/:id` |
| PUT (API) | `/api/reservas/:id` | Mismo `servicio.reemplazar`; 200 JSON |

**Campos editables (siete):** `estudiante`, `email`, `sala`, `fecha`, `turno`, `personas`, `estado`. El `id` se toma solo de la ruta; no es un campo del formulario.

**Reglas:** textos obligatorios; email con `@`; sala entre las tres opciones; turno `Mañana`/`Tarde`/`Noche`; `personas` entero de 1 a 6 (se comprueba que no esté vacío antes de `Number`, y luego finitud, entero y rango); `estado` `pendiente` o `confirmada`. Se rechazan campos extra, `_id` y operadores. El formulario siempre envía los siete campos; los omitidos no se completan con los valores anteriores.

**Destino del 303:** el detalle `/reservas/:id` (las acciones se ofrecen desde el detalle; el listado solo tiene "Ver detalle").

**Errores:**

| Caso | Respuesta |
| --- | --- |
| ID con formato inválido (GET o POST) | 400 HTML |
| ID válido que no existe | 404 HTML |
| Entrada inválida | 400, vista `editar` con explicación, id y textos recibidos; no redirige y el documento queda intacto |
| Mongoose rechaza el guardado | El manejador general vuelve a `editar` (400) usando `res.locals.edicion`, antes de la rama de creación |
| Error inesperado | 500 con mensaje seguro; la API sigue respondiendo JSON |

La vista compartida `no-encontrado` muestra el código real (400, 404 o 500) y no afirma siempre 404.

**Cancelar** es un enlace al detalle: no envía el formulario y no escribe nada.

## 13. Heredado: contrato de `GET /api/reservas` (TP 10, sin cambios)

### Parámetros (todos opcionales)

| Parámetro | Valores | Predeterminado |
| --- | --- | --- |
| `sala` | Texto no vacío; igualdad exacta luego de `trim` (no es búsqueda por fragmentos) | sin filtro |
| `orden` | `estudiante`, `personas-asc`, `personas-desc` | `estudiante` |
| `pagina` | Entero de 1 a 1000 | `1` |
| `limite` | Entero de 1 a 20 | `2` |

Cualquier otro parámetro (por ejemplo `select`), un parámetro repetido, un valor vacío, no entero o fuera de rango responde **400** JSON sin escribir datos. El cliente no puede elegir campos ni operadores: `select`, `sort` y `skip` los arma el servidor.

### Orden de resolución

1. **Filtro:** `filtro = {}` y, si llegó `sala`, `filtro.sala = sala.trim()`.
2. **Orden:** el servicio traduce la opción a un objeto de sort con una lista cerrada y agrega `_id` ascendente para desempatar:
   `estudiante → { estudiante: 1, _id: 1 }`, `personas-asc → { personas: 1, _id: 1 }`, `personas-desc → { personas: -1, _id: 1 }`.
3. **Páginas:** el controlador exige un único texto por parámetro, convierte con `Number` y comprueba `Number.isInteger` y los rangos. El servicio calcula `salto = (pagina - 1) * limite`, cuenta con `countDocuments(filtro)` y busca con ese mismo filtro encadenando `sort`, `skip`, `limit` y `lean`.
4. **Campos:** `select("estudiante email sala fecha turno personas estado")`. Se conserva `_id` solo para construir `id`; no se expone `_id` ni `__v`.

### Respuesta exitosa (200)

```json
{
  "datos": [
    {
      "id": "…",
      "estudiante": "Ana Ejemplo",
      "email": "ana@example.com",
      "sala": "Sala Norte",
      "fecha": "2026-10-28",
      "turno": "Mañana",
      "personas": 2,
      "estado": "pendiente"
    }
  ],
  "pagina": 1,
  "limite": 2,
  "total": 4,
  "paginas": 2
}
```

`total` cuenta todas las coincidencias y `paginas` es `Math.ceil(total / limite)`. Una página fuera de resultados responde **200** con `datos` vacío; no se ajusta a la última ni da 404. Sin coincidencias: `datos: []`, `total: 0`, `paginas: 0`.

`GET /api/reservas/:id` no cambia. El HTML conserva su arreglo (`listar`) y `/estado` el total global (`contar`).
