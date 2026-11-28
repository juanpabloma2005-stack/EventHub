const storageService = require('../services/storageService');

// Genera una URL pre-firmada para subir un archivo a Amazon S3.
const getUploadUrl = async (req, res) => {
  const result = await storageService.createPresignedUploadUrl(req.body);
  res.json({ data: result });
};

// Genera una URL pre-firmada para consultar o descargar un archivo de Amazon S3.
const getDownloadUrl = async (req, res) => {
  const result = await storageService.createPresignedDownloadUrl(req.query.key);
  res.json({ data: result });
};

module.exports = {
  getUploadUrl,
  getDownloadUrl,
};
