# HOLUBOV Flow

**Logistics Workflow Automation — v0.2.0**

A lightweight, AI-assisted automation prototype for processing freight requests, validating data, preventing duplicate submissions, and delivering operational updates to Google Sheets and Telegram.

A self-initiated HOLUBOV Technical Lab project, tested locally with synthetic data and real external integrations. Not a production deployment or commissioned client project.

## Run on macOS

Node.js 22 or 24 recommended. Open Terminal in this folder (check `pwd` and `ls`). No npm packages are needed for this project.

```sh
node --version
npm test
npm run demo
open output/report.html
npm run demo:mock
```

The original v0.1 CLI remains unchanged (see [original README](docs/v0.1-README.md)). `demo:mock` starts real loopback HTTP servers and simulates downstream webhooks in memory, twice. It does not connect to real Google Sheets or Telegram. See `demo/integration-mock-run.txt` and `demo/test-run.txt` for captured runs. Tests are independent of real credentials.

## Live demo setup

Follow [n8n setup](docs/SETUP.md). One n8n workflow with two delivery routes (Sheets upsert, Telegram notification) is supplied in `integrations/n8n-workflow.json`. The workflow is supplied as a reusable configuration template and has been tested locally with real Google Sheets and Telegram integrations. It is not deployed to production. Import and select credentials; do not expose n8n or intake to the internet. The intake uses local HTTP and can work with a local n8n instance or a configured HTTPS endpoint.

```sh
cp .env.example .env
chmod 600 .env
# Edit .env locally with your webhook secret and production webhook URLs.
npm start
# Second Terminal, same directory:
npm run demo:integration
npm run demo:integration
curl -s http://127.0.0.1:8787/status
```

Use a new dedicated sheet and private test bot/chat. Expected first clean run: 3 accepted, 1 duplicate, 1 conflict, 2 invalid; 3 spreadsheet rows, 3 Telegram messages. Second run: 4 duplicates, 1 conflict, 2 invalid; no new rows or messages. These are the expected acceptance criteria for a clean demonstration run. See the Verification section for observed local test results.

## Architecture / why

`POST /requests` → validate/normalize and compare ID + fingerprint (existing `workflow.mjs`) → commit local registry and delivery state together → call n8n Sheets route → persist acknowledgement → call Telegram route → persist acknowledgement. Only accepted records or identical records with pending delivery can trigger external effects. `GET /status` reports delivery stage, not customer fields. The original CLI uses `output/`; integration server uses `integration-output/`, deliberately separate. It has no status editing endpoint; each intake is `new`.

`integration.mjs` contains `sheetRow`, `summary`, `webhookAdapter`, `openIntake`. `server.mjs` owns HTTP and process lock. `demo-integration.mjs` submits the original sample file. `mock-demo.mjs` is a disposable simulation. `test/integration.test.mjs` exercises real HTTP against simulated downstream services.

### Errors and retries

HTTP 201 = newly accepted with both ACKs; 200 = identical replay completed; 422 = invalid; 409 = conflict; 503 = accepted locally but external delivery incomplete. A 503 is NOT proof nothing happened externally. Re-submit identical data to retry a pending Sheets upsert (same ID); no Telegram call until sheet acknowledgement. Telegram send is non-idempotent: timeout/non-matching ACK/crash after send may mean delivered. The server marks this uncertain, never automatically resends, and requires inspecting the private chat for the request ID before reconciling:

```sh
# If message exists:
curl -s -X POST http://127.0.0.1:8787/reconcile -H 'Content-Type: application/json' -d '{"id":"DEMO-001","action":"delivered"}'
# ONLY if verified absent and no in-flight execution remains:
curl -s -X POST http://127.0.0.1:8787/reconcile -H 'Content-Type: application/json' -d '{"id":"DEMO-001","action":"retry"}'
```

No exactly-once external delivery guarantee. A timeout might leave n8n running, so inspect executions before retrying any ambiguous external write. Single local writer; do not run a second app against the same sheet. No concurrent external edits/automation. Local atomic rename is not an enterprise transaction or durable fsync guarantee. No background job; repeat the original request manually to resume pending sheet delivery. Do not delete local state while keeping old sheet/chat data. Use a new test sheet/chat with fresh state if a clean demo is necessary. Ctrl+C stops server; if interrupted uncleanly, remove `integration-output/.lock` only after verifying no other process is using it. State corruption fails closed.

## Security boundaries

Only loopback intake, no public tunnel, no application authentication (demo only); local processes are trusted. Header secret authenticates outbound webhooks, not end users. HTTPS for nonlocal URLs, no redirects, request size cap, validation, spreadsheet formula prefix defense, no email/customer in Telegram summary. Bot and Google credentials live only in n8n, never in code. No real records, public credentials, or production deployment. Exclude `.env`, runtime directories, n8n credential exports and secrets from Git. See [setup](docs/SETUP.md) for screenshot redaction and cleanup.

## Verification

Local testing completed on November 27, 2026.

**Test environment**

- MacBook Air M4 / macOS
- Node.js v26.7.0
- n8n v2.49.8, running with Node.js 24
- Google Sheets API
- Telegram Bot API

**Verified results**

| Test | Result |
| --- | --- |
| Automated tests | 19/19 passed |
| Initial batch | 7 submissions processed |
| Valid unique requests | 3 accepted |
| Duplicate submission | Correctly identified |
| Conflicting request | Rejected with HTTP 409 |
| Invalid submissions | Rejected with HTTP 422 |
| Google Sheets integration | Live delivery verified |
| Telegram integration | Live delivery verified |
| Repeated batch execution | No additional local records |
| Node.js restart | Persistent state restored |
| Integration outage | HTTP 503; request retained |
| Delivery recovery | Successful after identical resubmission |
| Final local registry | 4 unique requests |
| Final delivery state | All 4 requests marked as sent to both destinations |

The initial live run produced three spreadsheet records and three Telegram notifications. A fourth request was retained during a controlled n8n outage and successfully processed after service restoration.

**Limitations**

- Local demonstration using synthetic data only.
- Recovery requires manual resubmission.
- No background retry scheduler.
- No guaranteed exactly-once external delivery.
- No production monitoring or public deployment.
- No measured customer ROI or business performance claims.

See [Setup instructions](docs/SETUP.md) and
[Commercial demonstration materials](docs/COMMERCIAL.md).