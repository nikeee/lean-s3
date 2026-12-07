import { defineConfig } from "vite-plus";

export default defineConfig({
	pack: {
		entry: ["src/index.ts"],
		target: "esnext",
	},
	fmt: {
		ignorePatterns: ["*.md"],
		arrowParens: "avoid",
	},
	staged: {
		"*.{js,ts}": "vp fmt",
	},
});
