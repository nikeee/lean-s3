import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { Agent } from "undici";

import { S3Client } from "./index.ts";

void test("closing a client does not close a caller-provided dispatcher", async () => {
	const dispatcher = new Agent();
	const client = new S3Client({
		endpoint: "https://s3.example.com",
		accessKeyId: "test",
		secretAccessKey: "test-secret",
		region: "us-east-1",
		bucket: "test-bucket",
		dispatcher,
	});

	try {
		await client.close();

		assert.equal(dispatcher.closed, false);
		await assert.rejects(client.bucketExists("test-bucket"), /S3Client is closed\./);
	} finally {
		await dispatcher.close();
	}
});

void test("HEAD requests reuse the connection", async () => {
	let connections = 0;
	const server = createServer((_req, res) => {
		res.writeHead(200, {
			"content-length": "3",
			"content-type": "text/plain",
			etag: '"abc"',
			"last-modified": new Date(0).toUTCString(),
		});
		res.end();
	});
	server.on("connection", () => connections++);
	server.listen(0, "127.0.0.1");
	await once(server, "listening");

	const client = new S3Client({
		endpoint: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
		accessKeyId: "test",
		secretAccessKey: "test-secret",
		region: "us-east-1",
		bucket: "test-bucket",
	});

	try {
		const file = client.file("a.txt");
		for (let i = 0; i < 10; ++i) {
			assert.equal(await file.exists(), true);
			assert.equal((await file.stat()).size, 3);
		}
		// The pool may open a second connection while the first one is still finishing its response.
		// Without connection reuse, this would be one connection per request (20).
		assert.ok(connections <= 2, `expected at most 2 connections, got ${connections}`);
	} finally {
		await client.close();
		server.close();
	}
});
