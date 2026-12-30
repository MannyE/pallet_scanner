import {
	sendHelixEvent,
	VerkadaError,
	type ScanEvent,
} from "./services/verkada.ts";

const CORS_HEADERS: Record<string, string> = {
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Methods": "GET, POST, OPTIONS",
	"Access-Control-Allow-Headers": "Content-Type, Authorization",
	"Access-Control-Max-Age": "86400",
};

function withCors(response: Response): Response {
	const headers = new Headers(response.headers);
	for (const [key, value] of Object.entries(CORS_HEADERS)) {
		headers.set(key, value);
	}
	return new Response(response.body, {
		status: response.status,
		statusText: response.statusText,
		headers,
	});
}

export default {
	async fetch(request: Request): Promise<Response> {
		// Handle CORS preflight requests before routing
		if (request.method === "OPTIONS") {
			return new Response(null, { status: 204, headers: CORS_HEADERS });
		}

		const response = await handleRequest(request);
		return withCors(response);
	},
} satisfies ExportedHandler;

async function handleRequest(request: Request): Promise<Response> {
	// 1: Strip url and determine path
	const url = new URL(request.url);

	// 2 Define healthcheck
	if (url.pathname === "/health") {
		if (request.method === "GET") {
			return Response.json(
				{ ok: true },
				{
					status: 200,
				},
			);
		} else {
			return Response.json(
				{ status: "Method not allowed" },
				{
					status: 405,
				},
			);
		}
	}

	// 3. Scan API handler
	else if (url.pathname === "/api/scans") {
		/* 
			Expected json structure: 
			{
				"event_id": "b65cc49b-30f0-4e23-8891-25c09e4a8a67",
				"pallet_id": "PLT-10482",
				"site_id": "ATL-01",
				"location_id": "DOCK-01",
				"scanner_id": "SCN-ATL-01",
				"event_type": "received",
				"occurred_at": "2026-12-29T15:12:00.000Z",
				"shipment_reference": "SHP-0182"
			}
		*/

		if (request.method === "POST") {
			// extract request body
			let request_body: unknown;
			try {
				request_body = await request.json();
			} catch {
				return Response.json(
					{ ok: false, code: "INVALID_JSON", error: "Invalid JSON body" },
					{ status: 400 },
				);
			}

			// validate submission
			const validationError = validate_submission(request_body);
			if (validationError) {
				return Response.json(
					{ ok: false, code: "INVALID_PAYLOAD", error: validationError },
					{ status: 400 },
				);
			}

			const scan = request_body as ScanEvent;

			try {
				const { videoEventId } = await sendHelixEvent(scan);
				return Response.json(
					{
						ok: true,
						event_id: scan.event_id,
						delivery_status: "delivered",
						...(videoEventId ? { video_event_id: videoEventId } : {}),
						message: "Scan delivered to Verkada Helix",
					},
					{
						status: 202,
					},
				);
			} catch (err) {
				if (err instanceof VerkadaError) {
					return Response.json(
						{ ok: false, code: err.code, error: err.message },
						{ status: err.httpStatus },
					);
				}
				return Response.json(
					{
						ok: false,
						code: "INTERNAL_ERROR",
						error: "Unexpected error while delivering scan",
					},
					{ status: 500 },
				);
			}
		} else {
			return Response.json(
				{ status: "Method not allowed" },
				{
					status: 405,
				},
			);
		}
	} else {
		return Response.json({ error: "Not found" }, { status: 404 });
	}
}

const VALID_EVENT_TYPES = ["received", "picked", "packed", "shipped"] as const;
type EventType = (typeof VALID_EVENT_TYPES)[number];

const ISO_8601_REGEX =
	/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

function validate_submission(data: unknown): string | null {
	if (typeof data !== "object" || data === null || Array.isArray(data)) {
		return "Body must be a JSON object";
	}

	const record = data as Record<string, unknown>;

	// ensure that all required fields are submitted and are non-empty strings
	const required_fields = [
		"event_id",
		"pallet_id",
		"site_id",
		"location_id",
		"scanner_id",
		"event_type",
		"occurred_at",
	] as const;

	for (const field of required_fields) {
		const value = record[field];
		if (typeof value !== "string" || value.trim() === "") {
			return `Field '${field}' must be a non-empty string`;
		}
	}

	if (!VALID_EVENT_TYPES.includes(record.event_type as EventType)) {
		return `Field 'event_type' must be one of: ${VALID_EVENT_TYPES.join(", ")}`;
	}

	// validate ISO 8601 timestamp
	const occurred_at = record.occurred_at as string;
	if (!ISO_8601_REGEX.test(occurred_at) || Number.isNaN(Date.parse(occurred_at))) {
		return "Field 'occurred_at' must be a valid ISO 8601 timestamp";
	}

	// validate optional shipment_reference if provided
	if (
		record.shipment_reference !== undefined &&
		(typeof record.shipment_reference !== "string" ||
			record.shipment_reference.trim() === "")
	) {
		return "Field 'shipment_reference' must be a non-empty string when provided";
	}

	return null;
}