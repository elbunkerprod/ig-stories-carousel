import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";

console.log("[b2] Initializing S3Client with:", {
  endpoint: process.env.B2_ENDPOINT,
  region: process.env.B2_REGION,
  hasKeyId: !!process.env.B2_KEY_ID,
  hasAppKey: !!process.env.B2_APPLICATION_KEY,
  bucket: process.env.B2_BUCKET_NAME,
});

const s3 = new S3Client({
  endpoint: process.env.B2_ENDPOINT,
  region: process.env.B2_REGION,
  credentials: {
    accessKeyId: process.env.B2_KEY_ID,
    secretAccessKey: process.env.B2_APPLICATION_KEY,
  },
  forcePathStyle: true,
});

export async function putBeats(beats) {
  console.log("[b2] Putting beats to B2...");
  try {
    await s3.send(new PutObjectCommand({
      Bucket: process.env.B2_BUCKET_NAME,
      Key: "beats.json",
      Body: JSON.stringify({ beats, updatedAt: Date.now() }),
      ContentType: "application/json",
    }));
    console.log("[b2] Put successful");
  } catch (e) {
    console.error("[b2] Put FAILED:", e);
    throw e;
  }
}

export async function getBeats() {
  try {
    console.log("[b2] Getting beats from B2...");
    const { Body } = await s3.send(new GetObjectCommand({
      Bucket: process.env.B2_BUCKET_NAME,
      Key: "beats.json",
    }));
    const data = JSON.parse(await Body.transformToString());
    console.log("[b2] Get successful, count:", data?.beats?.length);
    return data;
  } catch (e) {
    console.warn("[b2] Get failed (may be first run):", e.message);
    return null;
  }
}