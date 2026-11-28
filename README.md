# HOLUBOV Flow

HOLUBOV Flow is a self-initiated, AI-assisted freight intake automation prototype. It models a common logistics handoff where staff manually check incoming requests, enter them in a shared spreadsheet, and tell the operations team about new work. The prototype was tested locally with synthetic data.

## Quick start

Use Node.js 22 or later and npm. The application has zero npm dependencies. From the repository root:

```sh
npm test
npm run demo
npm run demo:mock
```

Open `output/report.html` in a browser after running the CLI demo. The CLI keeps its registry in `output/`, so another run with the same records demonstrates duplicate detection. The HTTP mock uses temporary state, runs two passes in one command, and starts fresh each time. It uses real loopback HTTP and simulates the downstream webhooks in memory. Both demos run without account credentials or n8n.

## What it does

- Validates and normalizes synthetic freight requests and produces HTML, JSON, and text batch reports.
- Uses a request ID and a fingerprint of normalized fields to distinguish identical replays from changed data under the same ID.
- Persists accepted records and delivery progress locally. The integration only attempts Telegram after Sheets acknowledges the upsert.
- Resumes pending Sheets delivery on identical resubmission. An ambiguous Telegram send requires an explicit operator decision because Telegram sends may have succeeded before the acknowledgement was lost.

## Architecture

```mermaid
flowchart LR
    A[Synthetic JSON fixtures] --> B[Batch CLI]
    A --> C[Loopback HTTP intake]
    B --> D[Shared validation and duplicate detection]
    C --> D
    B --> E[Local CLI registry and reports]
    C --> F[Local integration registry and delivery state]
    C -->|1. Upsert by request ID| G[n8n Sheets webhook]
    G --> H[Google Sheets]
    C -->|2. Notify after Sheets ACK| I[n8n Telegram webhook]
    I --> J[Telegram Bot API]
```

The stack is JavaScript ES modules, Node.js built-in HTTP, Fetch, filesystem and test APIs, JSON files for local persistence, and an n8n workflow that connects the REST webhooks to Google Sheets and Telegram. The CLI and HTTP intake share validation logic and maintain independent registries.

## Tests and demo evidence

| Check | Result |
| --- | --- |
| Automated tests | 19 passed on macOS with Node.js 22.23.5 and 26.7.0 on November 28, 2026 |
| CLI first run | 7 submissions, 3 accepted, 1 duplicate, 1 conflict, 2 invalid |
| HTTP mock first pass | Same outcomes as the CLI, with 3 simulated rows and 3 simulated notifications |
| HTTP mock replay | 4 duplicates, 1 conflict, 2 invalid. Destination totals stayed at 3 each |
| Live integrations | Project records from November 27 describe local Google Sheets and Telegram delivery and recovery after a controlled n8n outage |

See the [captured mock run](demo/integration-mock-run.txt), [sample HTML report](demo/report.html), and [verification notes](docs/VERIFICATION.md). See the [v0.2.1 release notes](docs/RELEASE-v0.2.1.md) for this portfolio update.

## Screenshots and walkthrough

![n8n editor with separate webhook, delivery, and acknowledgement nodes for Sheets and Telegram](demo/media/n8n-workflow.png)

[Watch the 12-second walkthrough (MP4)](demo/media/walkthrough.mp4). It shows synthetic rows in Google Sheets, the matching Telegram summaries, the n8n routes, and the automated test output from the earlier local run.

## Live integration

Follow the [local n8n setup](docs/SETUP.md) and import the [sanitized workflow template](integrations/n8n-workflow.json). Use a dedicated test sheet, a private bot chat, and your own credentials. The export contains placeholders for destination identifiers and requires credentials to be assigned after import.

After configuring n8n and `.env`, run `npm start`. In a second terminal run `npm run demo:integration` twice and inspect `/status` and the two destinations. The [setup guide](docs/SETUP.md) covers expected outcomes, recovery, and execution data handling.

## Limitations and production considerations

The HTTP intake binds to loopback and trusts local processes. It has no caller authentication. The shared header authenticates requests from the intake to n8n. Run the prototype with synthetic data on a trusted local machine.

The integration uses a single writer, a JSON state file, and manual recovery. It has no background queue, managed backups, or production monitoring. Upserting by ID assumes a dedicated sheet with no competing writers. External delivery has no exactly-once guarantee. A production design would need authenticated intake, managed storage, access controls, and monitored retries and reconciliation.
