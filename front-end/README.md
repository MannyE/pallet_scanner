# Dockline WMS

A standalone React + Vite warehouse operations application for recording pallet movements, managing scan stations, reviewing event history, and configuring external event synchronization.

## Quick start

Prerequisites: Node.js 20+ and npm.

```bash
npm ci
npm run dev
```

Open http://localhost:5173.

```bash
npm test       # automated logic and transport tests
npm run build  # compile to dist/
npm run preview
```

The application's navigation includes the scan console, event history, and settings. Local recording is enabled by default. Each new event gets an independent UUID; opening an existing record in the scan console preserves that record's original event reference for resubmission. Editing a previously recorded event creates a fresh reference.

## Project structure

```text
src/
  components/
    Layout.jsx
    ScanConsole.jsx
    History.jsx
    Settings.jsx
  lib/
    warehouse.js    # event data, validation, stations, local persistence
    delivery.js     # generic event transport and connectivity check
  App.jsx
  main.jsx
  styles.css
test/
  scan.test.js
```

## Event synchronization

Set **Settings → Event sync → External sync**, supply the full destination URL (for local development, `http://localhost:8787/api/scans`), optionally supply a local access token, and save. The production destination must be HTTPS with an access token. Tokens are held in memory only and need to be entered again after refreshing the page.

The transport sends:

```http
POST /api/scans
Content-Type: application/json
Authorization: Bearer <access token>
```

Example body:

```json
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
```

The optional shipment_reference is omitted when blank. The destination must acknowledge the same event_id in a successful HTTP response:

```json
{"ok":true,"event_id":"b65cc49b-30f0-4e23-8891-25c09e4a8a67","delivery_status":"received"}
```

Connectivity checks use GET /health (expected response: HTTP 200, JSON {"ok":true}). For cross-origin configuration, allow the frontend's exact origin, HTTP methods GET, POST and OPTIONS, and Content-Type and Authorization headers; return CORS headers on both success and error responses.

The application distinguishes local records, acknowledged records, rejection and unconfirmed outcome. Acknowledgment does not guarantee that an external downstream action has completed.

## Configuration and limitations

Facility and station data are configurable in `src/lib/warehouse.js`. The included facility identifiers and four stations are fictional. The most recent 200 attempts and non-secret settings are stored in the current browser's local storage. Existing data from earlier releases is not migrated into this separate application. Daily counts reflect retained attempts, not an authoritative shared inventory ledger.

This is a production-styled standalone frontend, not a production-hardened WMS. Before a real facility deployment, implement authenticated user roles, centralized durable storage, audit retention, network and device access controls, and server-side management of privileged credentials. Do not enter a vendor API key into the browser. Only use authorized destinations and non-sensitive test data.

## Verified behavior

The source was successfully compiled with Vite, and six automated tests passed. Browser checks covered desktop and mobile layouts, manual recording, inspection and filtering, resubmitting a prior event reference, local persistence, simulated external acknowledgment, and connectivity checks with a mocked endpoint.
