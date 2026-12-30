import { env } from "cloudflare:workers";

export type ScanEvent = {
	event_id: string;
	pallet_id: string;
	site_id: string;
	location_id: string;
	scanner_id: string;
	event_type: "received" | "picked" | "packed" | "shipped";
	occurred_at: string;
	shipment_reference?: string;
};

export type HelixEventPayload = {
	camera_id: string;
	event_type_uid: string;
	occurred_at: string;
	flagged: boolean;
	attributes: {
		event_id: string;
		pallet_id: string;
		site_id: string;
		location_id: string;
		scanner_id: string;
		event_type: string;
		shipment_reference?: string;
	};
};

export class VerkadaError extends Error {
	constructor(
		public readonly code: string,
		message: string,
		public readonly httpStatus: number,
	) {
		super(message);
		this.name = "VerkadaError";
	}
}

// Verkada API tokens live 30 minutes; refresh after 25 minutes to avoid edge-of-expiry 401s.
const TOKEN_TTL_MS = 25 * 60 * 1000;
let cachedToken: string | null = null;
let cachedTokenExpiresAt = 0;

export function buildHelixPayload(
	scan: ScanEvent,
	cameraId: string,
	eventTypeUid: string,
): HelixEventPayload {
	return {
		camera_id: cameraId,
		event_type_uid: eventTypeUid,
		occurred_at: scan.occurred_at,
		flagged: false,
		attributes: {
			event_id: scan.event_id,
			pallet_id: scan.pallet_id,
			site_id: scan.site_id,
			location_id: scan.location_id,
			scanner_id: scan.scanner_id,
			event_type: scan.event_type,
			...(scan.shipment_reference
				? { shipment_reference: scan.shipment_reference }
				: {}),
		},
	};
}

async function getVerkadaToken(forceRefresh = false): Promise<string> {
	const now = Date.now();
	if (!forceRefresh && cachedToken && now < cachedTokenExpiresAt) {
		return cachedToken;
	}

	const apiKey = env.VERKADA_API_KEY?.trim();
	if (!apiKey) {
		throw new VerkadaError(
			"MISSING_VERKADA_API_KEY",
			"Worker is missing VERKADA_API_KEY secret",
			500,
		);
	}

	let res: Response;
	try {
		res = await fetch(`${env.VERKADA_API_BASE_URL}/token`, {
			method: "POST",
			headers: {
				accept: "application/json",
				"x-api-key": apiKey,
			},
			signal: AbortSignal.timeout(10_000),
		});
	} catch {
		throw new VerkadaError(
			"VERKADA_AUTH_NETWORK_ERROR",
			"Unable to reach Verkada authentication endpoint",
			502,
		);
	}

	if (!res.ok) {
		throw new VerkadaError(
			"VERKADA_AUTH_FAILED",
			`Verkada token request failed (HTTP ${res.status})`,
			502,
		);
	}

	const data = (await res.json().catch(() => null)) as { token?: unknown } | null;
	if (!data || typeof data.token !== "string" || data.token.length === 0) {
		throw new VerkadaError(
			"VERKADA_AUTH_INVALID_RESPONSE",
			"Verkada token response did not include a token",
			502,
		);
	}

	cachedToken = data.token;
	cachedTokenExpiresAt = now + TOKEN_TTL_MS;
	return cachedToken;
}

async function postHelixEvent(
	payload: HelixEventPayload,
	token: string,
): Promise<Response> {
	try {
		return await fetch(`${env.VERKADA_API_BASE_URL}/v2/cameras/helix/events`, {
			method: "POST",
			headers: {
				accept: "application/json",
				"content-type": "application/json",
				"x-verkada-auth": token,
			},
			body: JSON.stringify(payload),
			signal: AbortSignal.timeout(10_000),
		});
	} catch {
		throw new VerkadaError(
			"VERKADA_HELIX_NETWORK_ERROR",
			"Unable to reach Verkada Helix endpoint",
			502,
		);
	}
}

export async function sendHelixEvent(
	scan: ScanEvent,
): Promise<{ videoEventId?: string }> {
	const payload = buildHelixPayload(
		scan,
		env.VERKADA_CAMERA_ID,
		env.VERKADA_EVENT_TYPE_UID,
	);

	let token = await getVerkadaToken();
	let res = await postHelixEvent(payload, token);

	// If cached token expired early, clear cache and retry once with a fresh token.
	if (res.status === 401) {
		cachedToken = null;
		cachedTokenExpiresAt = 0;
		token = await getVerkadaToken(true);
		res = await postHelixEvent(payload, token);
	}

	const body = (await res.json().catch(() => null)) as Record<
		string,
		unknown
	> | null;

	if (!res.ok) {
		const upstreamMessage =
			typeof body?.message === "string"
				? body.message
				: `Verkada Helix request failed (HTTP ${res.status})`;
		const status = res.status === 400 ? 400 : 502;
		throw new VerkadaError("VERKADA_HELIX_ERROR", upstreamMessage, status);
	}

	const videoEventId =
		typeof body?.event_id === "string" ? body.event_id : undefined;

	return { videoEventId };
}
