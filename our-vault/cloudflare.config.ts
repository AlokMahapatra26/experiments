import { bindings, defineConfig } from "cf/config";

export default defineConfig({
	worker: {
		name: "our-vault",
		compatibilityDate: "2026-12-31",
		entrypoint: "./src/worker/index.ts",
		observability: {
			enabled: true,
			traces: {
				enabled: true,
			},
		},
		assets: {
			notFoundHandling: "single-page-application",
			runWorkerFirst: ["/api/*"],
		},
		env: {
			APP_TITLE: bindings.text("Our Vault"),
			ANNIVERSARY_DATE: bindings.text("2024-02-14"),
			PARTNER_A_NAME: bindings.secret(),
			PARTNER_B_NAME: bindings.secret(),
			AUTH_SECRET: bindings.secret(),
			PARTNER_A_PASS: bindings.secret(),
			PARTNER_B_PASS: bindings.secret(),
			DB: bindings.d1({
				name: "our-vault-db",
				id: "00000000-0000-0000-0000-000000000000",
			}),
			BUCKET: bindings.r2({
				name: "our-vault-videos",
			}),
		},
	},
});
