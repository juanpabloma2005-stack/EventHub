const mongoose = require('mongoose');

// Abre la conexión principal a MongoDB usando la URI cargada desde .env.
const connectDB = async () => {
  const URI = process.env.MONGODB_URI;
  if (!URI) {
    throw new Error('MONGODB_URI is not defined in environment variables');
  }
  await mongoose.connect(URI);
};

module.exports = connectDB;
