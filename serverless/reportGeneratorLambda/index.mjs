import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'us-east-2',
});

// Construye el documento CSV con las estadísticas del evento y la lista de reservaciones.
const buildCsv = (event, summary, reservations) => {
  const lines = [
    'Report Type,Event Reservations Report',
    `Event ID,${event._id}`,
    `Event Name,"${String(event.name || '').replace(/"/g, '""')}"`,
    `Location,"${String(event.location || '').replace(/"/g, '""')}"`,
    `Date,${event.date}`,
    `Status,${event.status}`,
    `Max Capacity,${summary.maxCapacity}`,
    `Available Spots,${summary.availableSpots}`,
    `Occupied Spots,${summary.occupiedSpots}`,
    `Occupancy Percentage,${summary.occupancyPercentage}%`,
    `Confirmed Reservations,${summary.confirmedCount}`,
    `Used Tickets,${summary.usedCount}`,
    `Cancelled Reservations,${summary.cancelledCount}`,
    `Estimated Revenue,${summary.estimatedRevenue}`,
    '',
    'Ticket Code,Attendee Name,Attendee Email,Status,Reserved At,Used At',
  ];

  for (const r of reservations || []) {
    const name = r.attendee ? String(r.attendee.name || '').replace(/"/g, '""') : '';
    const email = r.attendee ? r.attendee.email || '' : '';
    lines.push(
      `${r.ticketCode},"${name}",${email},${r.status},${r.createdAt || ''},${r.usedAt || ''}`
    );
  }

  return lines.join('\n');
};

// Handler principal de AWS Lambda expuesto mediante Amazon API Gateway (RC-01 y RC-02).
export const handler = async (lambdaEvent) => {
  try {
    const body = typeof lambdaEvent.body === 'string'
      ? JSON.parse(lambdaEvent.body)
      : lambdaEvent;

    const { event, summary, reservations } = body;

    if (!event || !event._id || !summary) {
      return {
        statusCode: 400,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ error: 'Event and summary data are required' }),
      };
    }

    const csvContent = buildCsv(event, summary, reservations);
    const bucket = process.env.AWS_S3_BUCKET || 'eventhub-storage-isw621-2026';
    const region = process.env.AWS_REGION || 'us-east-2';
    const key = `reports/event-${event._id}-${Date.now()}.csv`;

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
      { expiresIn: 900 }
    );

    const fileUrl = `https://${bucket}.s3.${region}.amazonaws.com/${key}`;

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        key,
        fileUrl,
        downloadUrl,
        generatedAt: new Date().toISOString(),
      }),
    };
  } catch (error) {
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: error.message || 'Failed to generate report in Lambda' }),
    };
  }
};
