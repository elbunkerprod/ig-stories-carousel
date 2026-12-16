import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";

const s3 = new S3Client({
  endpoint: process.env.B2_ENDPOINT,
  region: process.env.B2_REGION,
  credentials: {
    accessKeyId: process.env.B2_KEY_ID,
    secretAccessKey: process.env.B2_APPLICATION_KEY,
  },
});

export async function putBeats(beats) {
  await s3.send(new PutObjectCommand({
    Bucket: process.env.B2_BUCKET_NAME,
    Key: "beats.json",
    Body: JSON.stringify({ beats, updatedAt: Date.now() }),
    ContentType: "application/json",
  }));
}

export async function getBeats() {
  try {
    const { Body } = await s3.send(new GetObjectCommand({
      Bucket: process.env.B2_BUCKET_NAME,
      Key: "beats.json",
    }));
    return JSON.parse(await Body.transformToString());
  } catch {
    return null;
  }
}