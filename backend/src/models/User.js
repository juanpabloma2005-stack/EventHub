const mongoose = require('mongoose');

// Define la estructura y reglas de validación del documento User.
const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: {
      type: String,
      default: null,
    },
    googleId: {
      type: String,
      default: null,
      index: true,
    },
    role: {
      type: String,
      enum: ['Administrator', 'Organizer', 'Attendee'],
      default: 'Attendee',
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    emailVerificationTokenHash: {
      type: String,
      default: null,
    },
    emailVerificationExpires: {
      type: Date,
      default: null,
    },
    passwordResetTokenHash: {
      type: String,
      default: null,
    },
    passwordResetExpires: {
      type: Date,
      default: null,
    },
    refreshTokenHashes: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

// Elimina campos sensibles cuando el documento se convierte a JSON.
userSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.passwordHash;
    delete ret.emailVerificationTokenHash;
    delete ret.emailVerificationExpires;
    delete ret.passwordResetTokenHash;
    delete ret.passwordResetExpires;
    delete ret.refreshTokenHashes;
    delete ret.__v;
    return ret;
  },
});

// Exporta el modelo User para consultas y escrituras sobre la colección users.
module.exports = mongoose.model('User', userSchema);
