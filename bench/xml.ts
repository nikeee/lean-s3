import { bench, suite } from "node:bench";

import { XMLParser } from "fast-xml-parser";

import * as s3mini from "./s3mini-xml.ts";
import { keep, runBenchmarks } from "./harness.ts";
// import { parseListPartsResult as runtimeGeneratedParser } from "../src/parsers.ts";

suite("xml parsing", () => {
	// Do we want to pass a buffer to our XML parser? Undici offers a buffer directly, which could
	// improve throughput due to an encoding step getting skipped

	const s = `<?xml version="1.0" encoding="UTF-8"?><ListPartsResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/"><Bucket>test-bucket</Bucket><Key>583ea250-5016-48e5-8b26-b3ce0d9e5822/foo-key-9000</Key><UploadId>tWA7cuzMIElE_sIi8weNVQJdxXnxZI9mhRT3hi9Xuaeqv4DjyteO64y_o4SuJP_E0Uf-D4Mzqeno7eWIakTtmlgabUjQ3uko2TE9Qv5BpztLPVqqJKEQnhulwkgLzcOs</UploadId><PartNumberMarker>0</PartNumberMarker><NextPartNumberMarker>3</NextPartNumberMarker><MaxParts>1000</MaxParts><IsTruncated>false</IsTruncated><Part><ETag>"4715e35cf900ae14837e3c098e87d522"</ETag><LastModified>2025-06-20T13:58:01.000Z</LastModified><PartNumber>1</PartNumber><Size>6291456</Size></Part><Part><ETag>"ce1b200f8c97447474929b722ed93b00"</ETag><LastModified>2025-06-20T13:58:02.000Z</LastModified><PartNumber>2</PartNumber><Size>6291456</Size></Part><Part><ETag>"3bc3be0b850eacf461ec036374616058"</ETag><LastModified>2025-06-20T13:58:02.000Z</LastModified><PartNumber>3</PartNumber><Size>1048576</Size></Part><Initiator><DisplayName>webfile</DisplayName><ID>75aa57f09aa0c8caeab4f8c24e99d10f8e7faeebf76c078efc7c6caea54ba06a</ID></Initiator><Owner><DisplayName>webfile</DisplayName><ID>75aa57f09aa0c8caeab4f8c24e99d10f8e7faeebf76c078efc7c6caea54ba06a</ID></Owner><StorageClass>STANDARD</StorageClass></ListPartsResult>`;

	// -> buffer and string perform basically the same
	// maybe we should use a buffer via undici, because undici could skip the string decoding

	const xmlParser = new XMLParser({
		ignoreAttributes: true,
		isArray: (_, jPath) =>
			jPath === "ListMultipartUploadsResult.Upload" ||
			jPath === "ListBucketResult.Contents" ||
			jPath === "ListPartsResult.Part" ||
			jPath === "DeleteResult.Deleted" ||
			jPath === "DeleteResult.Error",
	});

	bench("fast-xml-parser", b => {
		b.start();
		for (let i = 0; i < 10000; ++i) {
			keep(xmlParser.parse(s));
		}
		b.end(10000);
	});

	// currently unused
	/*
	bench("custom parser (static file)", b => {
		b.start();
		for (let i = 0; i < 10000; ++i) {
			keep(parse(s));
		}
		b.end(10000);
	});
	*/

	/*
	bench("custom parser (runtime-generated)", { tags: ["baseline"] }, b => {
		b.start();
		for (let i = 0; i < 10000; ++i) {
			keep(runtimeGeneratedParser(s));
		}
		b.end(10000);
	});
	*/

	bench("xml parser of s3mini", b => {
		b.start();
		for (let i = 0; i < 10000; ++i) {
			keep(s3mini.parseXml(s));
		}
		b.end(10000);
	});
});

await runBenchmarks();
