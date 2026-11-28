const crypto = require('node:crypto');
const { S3Client, PutObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const createError = require('../utils/createError');

// Crea el cliente de Amazon S3 con la región configurada en variables de entorno.
const getS3Client = () => {
  return new S3Client({
    region: process.env.AWS_REGION || 'us-east-2',
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  });
};

// Genera una URL pre-firmada de S3 para subir un archivo de forma segura desde el cliente.
const createPresignedUploadUrl = async ({ fileName, contentType, folder = 'events' }) => {
  const allowedFolders = ['events', 'reports'];
  if (!allowedFolders.includes(folder)) {
    throw createError(400, 'Invalid storage folder');
  }

  const cleanName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const key = `${folder}/${Date.now()}-${crypto.randomUUID()}-${cleanName}`;
  const bucket = process.env.AWS_S3_BUCKET || 'eventhub-storage-bucket';
  const region = process.env.AWS_REGION || 'us-east-2';

  const hasAwsCredentials = Boolean(
    process.env.AWS_ACCESS_KEY_ID &&
    process.env.AWS_SECRET_ACCESS_KEY &&
    process.env.NODE_ENV !== 'test'
  );

  const fileUrl = `https://${bucket}.s3.${region}.amazonaws.com/${key}`;

  if (!hasAwsCredentials) {
    return {
      uploadUrl: `https://mock-s3-upload.local/${bucket}/${key}`,
      fileUrl,
      key,
      simulated: true,
    };
  }

  const client = getS3Client();
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    ContentType: contentType,
  });

  const uploadUrl = await getSignedUrl(client, command, { expiresIn: 300 });

  return {
    uploadUrl,
    fileUrl,
    key,
    simulated: false,
  };
};

// Genera una URL pre-firmada de lectura para descargar o consultar un archivo almacenado en S3.
const createPresignedDownloadUrl = async (key) => {
  if (!key) {
    throw createError(400, 'File key is required');
  }

  const bucket = process.env.AWS_S3_BUCKET || 'eventhub-storage-bucket';
  const region = process.env.AWS_REGION || 'us-east-2';

  const hasAwsCredentials = Boolean(
    process.env.AWS_ACCESS_KEY_ID &&
    process.env.AWS_SECRET_ACCESS_KEY &&
    process.env.NODE_ENV !== 'test'
  );

  if (!hasAwsCredentials) {
    return {
      downloadUrl: `https://${bucket}.s3.${region}.amazonaws.com/${key}`,
      key,
      simulated: true,
    };
  }

  const client = getS3Client();
  const command = new GetObjectCommand({
    Bucket: bucket,
    Key: key,
  });

  const downloadUrl = await getSignedUrl(client, command, { expiresIn: 900 });

  return {
    downloadUrl,
    key,
    simulated: false,
  };
};

// Sube contenido directamente a Amazon S3 desde el backend (por ejemplo, reportes CSV o PDF).
const uploadBuffer = async ({ key, body, contentType = 'text/csv' }) => {
  const bucket = process.env.AWS_S3_BUCKET || 'eventhub-storage-bucket';
  const region = process.env.AWS_REGION || 'us-east-2';
  const fileUrl = `https://${bucket}.s3.${region}.amazonaws.com/${key}`;

  const hasAwsCredentials = Boolean(
    process.env.AWS_ACCESS_KEY_ID &&
    process.env.AWS_SECRET_ACCESS_KEY &&
    process.env.NODE_ENV !== 'test'
  );

  if (!hasAwsCredentials) {
    return { key, fileUrl, simulated: true };
  }

  const client = getS3Client();
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: body,
    ContentType: contentType,
  });

  await client.send(command);
  return { key, fileUrl, simulated: false };
};

module.exports = {
  createPresignedUploadUrl,
  createPresignedDownloadUrl,
  uploadBuffer,
};
