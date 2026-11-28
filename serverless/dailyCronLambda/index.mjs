import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses';

const s3Client = new S3Client({ region: process.env.AWS_REGION || 'us-east-2' });
const sesClient = new SESClient({ region: process.env.AWS_REGION || 'us-east-2' });

// Handler de AWS Lambda invocado automáticamente por Amazon EventBridge Scheduler todos los días a las 11:00 PM (RC-04).
export const handler = async () => {
  const now = new Date();
  const bucket = process.env.AWS_S3_BUCKET || 'eventhub-storage-isw621-2026';
  const region = process.env.AWS_REGION || 'us-east-2';
  const fromEmail = process.env.AWS_SES_FROM_EMAIL;
  const backendUrl = process.env.BACKEND_API_URL;
  const cronSecret = process.env.CRON_SECRET || '';

  let backendSummary = null;

  // Si el backend público ya está desplegado, dispara la agregación completa desde Express + MongoDB.
  if (backendUrl) {
    try {
      const response = await fetch(`${backendUrl.replace(/\/$/, '')}/api/reports/daily-summary`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Cron-Secret': cronSecret,
        },
      });
      backendSummary = await response.json();
    } catch (err) {
      backendSummary = { error: err.message };
    }
  }

  // Además, genera y almacena en S3 la bitácora oficial del Cron Job de EventBridge y envía notificación por SES.
  const csvLines = [
    'Report Type,EventHub Automated Daily Cron Job (RC-04)',
    `Executed At,${now.toISOString()}`,
    `Bucket,${bucket}`,
    `Backend Synced,${backendUrl ? 'Yes' : 'Standalone Lambda Execution'}`,
  ];

  const csvContent = csvLines.join('\n');
  const key = `reports/daily-cron-${now.toISOString().slice(0, 10)}-${Date.now()}.csv`;
  const fileUrl = `https://${bucket}.s3.${region}.amazonaws.com/${key}`;

  await s3Client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: Buffer.from(csvContent, 'utf-8'),
      ContentType: 'text/csv',
    })
  );

  const downloadUrl = await getSignedUrl(
    s3Client,
    new GetObjectCommand({ Bucket: bucket, Key: key }),
    { expiresIn: 86400 }
  );

  if (fromEmail) {
    await sesClient.send(
      new SendEmailCommand({
        Source: fromEmail,
        Destination: { ToAddresses: [fromEmail] },
        Message: {
          Subject: {
            Data: 'EventHub - Reporte Diario Automático (Cron Job 11:00 PM)',
            Charset: 'UTF-8',
          },
          Body: {
            Html: {
              Data: `
                <h2>Reporte Diario Automático - EventHub (RC-04)</h2>
                <p>El proceso programado diario se ejecutó automáticamente en AWS Lambda + EventBridge.</p>
                <ul>
                  <li><strong>Fecha de ejecución:</strong> ${now.toISOString()}</li>
                  <li><strong>Descargar reporte desde S3:</strong> <a href="${downloadUrl}">${key}</a></li>
                </ul>
              `,
              Charset: 'UTF-8',
            },
          },
        },
      })
    );
  }

  return {
    statusCode: 200,
    body: JSON.stringify({
      executedAt: now.toISOString(),
      key,
      fileUrl,
      backendSummary,
    }),
  };
};
