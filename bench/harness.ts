/**
 * Shared runner for the `node:bench` benchmarks (requires `node --experimental-bench`).
 *
 * The built-in `spec` reporter neither shows suite names nor compares benchmarks, so this prints
 * one table per suite, relative to the benchmark tagged `baseline` (or the fastest one).
 */
import { run } from "node:bench";

export type Result = {
	/** Suite path, joined with " > " */
	group: string;
	name: string;
	/** Mean time per operation in ns */
	ns: number;
	/** Half-width of the 95% confidence interval, relative to the mean */
	ci: number;
	baseline: boolean;
	error?: string;
};

let _sink: unknown;
/** Keeps a value observable, so the optimizer cannot drop the computation producing it. */
export function keep(value: unknown): void {
	_sink = value;
}

/**
 * Runs all benchmarks declared so far. Must be called in the same turn as the declarations.
 */
export async function runBenchmarks({ print = true } = {}): Promise<Result[]> {
	const results: Result[] = [];
	let pending: Result[] = [];
	for await (const { type, data } of run()) {
		if (type !== "bench:complete" || data.skip !== undefined) continue;

		const r = toResult(data);
		if (print && pending.length > 0 && pending[0]!.group !== r.group) {
			printGroup(pending);
			pending = [];
		}
		pending.push(r);
		results.push(r);
	}
	if (print && pending.length > 0) printGroup(pending);
	return results;
}

function toResult(data: any): Result {
	const path: string[] = data.namePath;
	const base = {
		group: path.slice(0, -1).join(" > "),
		name: data.name,
		baseline: data.tags.includes("baseline"),
	};
	if (data.error !== undefined) {
		return {
			...base,
			ns: Number.NaN,
			ci: Number.NaN,
			error: String(data.error?.message ?? data.error),
		};
	}
	const { mean, confidenceInterval } = data.summary;
	return {
		...base,
		ns: 1e9 / mean,
		ci: (confidenceInterval.upper - confidenceInterval.lower) / 2 / mean,
	};
}

export function formatTime(ns: number): string {
	if (ns < 1e3) return `${ns.toFixed(1)} ns`;
	if (ns < 1e6) return `${(ns / 1e3).toFixed(2)} µs`;
	if (ns < 1e9) return `${(ns / 1e6).toFixed(2)} ms`;
	return `${(ns / 1e9).toFixed(2)} s`;
}

function printGroup(results: Result[]): void {
	const ok = results.filter(r => r.error === undefined);
	const reference =
		ok.find(r => r.baseline) ??
		ok.reduce<Result | undefined>((a, b) => (a && a.ns <= b.ns ? a : b), undefined);
	const width = Math.max(...results.map(r => r.name.length));

	console.log(`\n${results[0]!.group || "(root)"}`);
	for (const r of results) {
		const name = r.name.padEnd(width);
		if (r.error !== undefined) {
			console.log(`  ${name}  error: ${r.error}`);
			continue;
		}
		const time = `${formatTime(r.ns)}/op`.padStart(14);
		const ci = `±${(r.ci * 100).toFixed(1)}%`.padStart(7);
		const factor =
			r === reference
				? r.baseline
					? "baseline"
					: "fastest"
				: `${(r.ns / reference!.ns).toFixed(2)}x`;
		console.log(`  ${name}  ${time}  ${ci}  ${factor}`);
	}
}
