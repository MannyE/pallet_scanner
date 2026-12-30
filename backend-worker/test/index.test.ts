import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";
import { buildHelixPayload } from "../src/services/verkada.ts";

describe("backend-worker", () => {
	it("responds ok on GET /health with CORS headers", async () => {
		const response = await exports.default.fetch("https://example.com/health");
		expect(response.status).toBe(200);
		expect(response.headers.get("access-control-allow-origin")).toBe("*");
		expect(await response.json()).toEqual({ ok: true });
	});

	it("handles CORS preflight OPTIONS requests", async () => {
		const response = await exports.default.fetch(
			"https://example.com/api/scans",
			{ method: "OPTIONS" },
		);
		expect(response.status).toBe(204);
		expect(response.headers.get("access-control-allow-methods")).toContain(
			"POST",
		);
		expect(response.headers.get("access-control-allow-headers")).toContain(
			"Authorization",
		);
	});

	it("rejects invalid scan payloads with 400", async () => {
		const response = await exports.default.fetch(
			"https://example.com/api/scans",
			{
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ event_id: "123" }),
			},
		);
		expect(response.status).toBe(400);
		const body = (await response.json()) as { ok: boolean; code: string };
		expect(body.ok).toBe(false);
		expect(body.code).toBe("INVALID_PAYLOAD");
	});

	it("transforms a ScanEvent into a Verkada Helix v2 payload", () => {
		const payload = buildHelixPayload(
			{
				event_id: "b65cc49b-30f0-4e23-8891-25c09e4a8a67",
				pallet_id: "PLT-10482",
				site_id: "ATL-01",
				location_id: "DOCK-01",
				scanner_id: "SCN-ATL-01",
				event_type: "received",
				occurred_at: "2026-12-29T15:12:00.000Z",
			},
			"cam-123",
			"evt-type-456",
		);

		expect(payload).toEqual({
			camera_id: "cam-123",
			event_type_uid: "evt-type-456",
			occurred_at: "2026-12-29T15:12:00.000Z",
			flagged: false,
			attributes: {
				event_id: "b65cc49b-30f0-4e23-8891-25c09e4a8a67",
				pallet_id: "PLT-10482",
				site_id: "ATL-01",
				location_id: "DOCK-01",
				scanner_id: "SCN-ATL-01",
				event_type: "received",
			},
		});
		expect("shipment_reference" in payload.attributes).toBe(false);
	});
});
