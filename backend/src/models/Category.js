const mongoose = require('mongoose');

// Define la estructura y reglas de validación del documento Category.
const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

// Exporta el modelo Category para consultas y escrituras sobre la colección categories.
module.exports = mongoose.model('Category', categorySchema);
