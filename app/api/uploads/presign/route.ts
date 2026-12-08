import { S3Client } from "@aws-sdk/client-s3";
import { createPresignedPost } from "@aws-sdk/s3-presigned-post";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const { fileName, contentType } = await request.json();
  const bucket = process.env.AWS_S3_BUCKET;
  if (!bucket || !fileName || !contentType) return NextResponse.json({ error: "Upload configuration or file details missing." }, { status: 400 });
  const safeName = String(fileName).replace(/[^a-zA-Z0-9._-]/g, "_");
  const client = new S3Client({ region: process.env.AWS_REGION });
  const signed = await createPresignedPost(client, { Bucket: bucket, Key: `assignments/${Date.now()}-${safeName}`, Expires: 300, Conditions: [["content-length-range", 1, 10_000_000], ["eq", "$Content-Type", contentType]] });
  return NextResponse.json(signed);
}
