import { bench, suite } from "node:bench";

import { S3Client as AWSS3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { AwsClient as AWSs4FetchClient } from "aws4fetch";
import { Client as MinioClient } from "minio";
import { S3mini as S3miniClient } from "s3mini";

import { S3Client as LeanS3Client } from "../dist/index.mjs";
import { keep, runBenchmarks } from "./harness.ts";

/** Presign operations per sample */
const ops = 1000;

suite("presign", () => {
	//#region aws sdk
	{
		const awsS3 = new AWSS3Client({
			region: "auto",
			endpoint: "https://localhost:9000",
			requestChecksumCalculation: "WHEN_REQUIRED",
			credentials: {
				accessKeyId: "sample-key-id",
				secretAccessKey: "sample-secret-key",
			},
		});
		async function generatePresignedUrl(bucketName, key, expiresIn) {
			return await getSignedUrl(
				awsS3,
				new PutObjectCommand({
					Bucket: bucketName,
					Key: key,
					ContentType: "image/jpeg",
				}),
				{ expiresIn },
			);
		}

		bench("@aws-sdk/s3-request-presigner", async b => {
			b.start();
			for (let i = 0; i < ops; ++i) {
				keep(await generatePresignedUrl("test-bucket", "path.json", 3600));
			}
			b.end(ops);
		});
	}
	//#endregion
	//#region s3mini
	{
		const s3mini = new S3miniClient({
			region: "auto",
			endpoint: "https://localhost:9000",
			accessKeyId: "sample-key-id",
			secretAccessKey: "sample-secret-key",
		});
		bench("s3mini", async b => {
			b.start();
			for (let i = 0; i < ops; ++i) {
				keep(await s3mini.getPresignedUrl("PUT", "uploads/file.bin", 3600));
			}
			b.end(ops);
		});
	}
	//#endregion
	//#region lean-s3
	{
		const leanS3 = new LeanS3Client({
			region: "auto",
			endpoint: "https://localhost:9000",
			accessKeyId: "sample-key-id",
			secretAccessKey: "sample-secret-key",
			bucket: "test-bucket",
		});

		const options = {
			expiresIn: 3600,
		};

		bench("lean-s3", { tags: ["baseline"] }, b => {
			b.start();
			for (let i = 0; i < ops; ++i) {
				keep(leanS3.presign("path.json", options));
			}
			b.end(ops);
		});
	}
	//#endregion
	//#region aws4fetch
	{
		const aws4FetchClient = new AWSs4FetchClient({
			region: "auto",
			accessKeyId: "sample-key-id",
			secretAccessKey: "sample-secret-key",
		});

		const toSign = new Request(new URL("https://localhost:9000/test-bucket/path.json"));
		const options = { method: "GET" };

		bench("aws4fetch", async b => {
			b.start();
			for (let i = 0; i < ops; ++i) {
				keep(await aws4FetchClient.sign(toSign, options));
			}
			b.end(ops);
		});
	}
	//#endregion
	//#region minio
	{
		const client = new MinioClient({
			region: "auto",
			port: 9000,
			endPoint: "localhost",
			accessKey: "sample-key-id",
			secretKey: "sample-secret-key",
		});

		bench("minio client", async b => {
			b.start();
			for (let i = 0; i < ops; ++i) {
				keep(await client.presignedGetObject("test-bucket", "path.json"));
			}
			b.end(ops);
		});
	}
	//#endregion
});

await runBenchmarks();
