const mongoose = require("mongoose");

const esquemaUsuario = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, "El email es obligatorio"],
      unique: true,
      trim: true,
      lowercase: true,
    },
    // select:false: las consultas normales no traen el hash. Quien lo necesita
    // (autenticar) lo pide de forma explícita con select("+claveHash").
    claveHash: {
      type: String,
      required: [true, "El hash de la clave es obligatorio"],
      select: false,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// Modelo "Usuario" asociado explícitamente a la colección "usuarios".
// Usuario.init() (en index.js) espera la creación del índice único antes de escuchar.
const Usuario = mongoose.model("Usuario", esquemaUsuario, "usuarios");

module.exports = { Usuario };
