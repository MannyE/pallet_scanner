import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "backend-worker",
		compatibilityDate: "2026-12-16",
		entrypoint,
		observability: {
			enabled: true,
			logs: { enabled: true },
			traces: { enabled: true, headSamplingRate: 0.05 },
			issues: { enabled: true },
		},
		env: {
			VERKADA_API_BASE_URL: bindings.text("https://api.verkada.com"),
			VERKADA_CAMERA_ID: bindings.text("197a7b2b-c73c-4395-a081-0985c5721154"),
			VERKADA_EVENT_TYPE_UID: bindings.text("899483a6-8a89-451b-beee-76c3a912ad3e"),
			VERKADA_API_KEY: bindings.secret(),
		},
	},
});
