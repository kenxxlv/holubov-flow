# Verification

## Clean snapshot run · November 28, 2026

The automated tests and both demos ran from a clean Git snapshot on macOS with Node.js 22.23.5 and 26.7.0. The npm commands ran with npm 11.19.0 on Node.js 26. The Node.js 22 run executed the same test and demo entry points directly. No npm dependencies were installed. The snapshot contained no local `.env`, integration state, or account credentials.

- `npm test` passed 19 of 19 tests. Coverage includes normalized duplicates, conflicting IDs, invalid requests, persistent CLI status, failed or invalid downstream acknowledgements, ambiguous Telegram delivery, restart, reconciliation, and concurrent identical submissions.
- `npm run demo` processed seven submissions and produced the registry and HTML, JSON, and text reports. It accepted three unique requests, counted one duplicate and one conflict, and rejected two invalid requests.
- `npm run demo:mock` reproduced those outcomes over loopback HTTP. The second pass had four duplicates, one conflict, and two invalid requests. Both destination counts stayed at three.

## Earlier live integration record · November 27, 2026

The project’s earlier local acceptance record describes the following outcomes using Node.js 24 for n8n v2.49.8, a test Google Sheet, a private Telegram bot, and synthetic inputs.

- The initial batch produced three spreadsheet rows and three Telegram messages.
- Replaying the batch left the local registry unchanged. Final destination counts after that replay were left unchecked in the earlier acceptance record.
- Local state survived a server restart. During a controlled n8n outage, an additional request received HTTP 503 and remained in the local registry. Identical resubmission after restoration completed delivery. Local state recorded four requests as sent to both destinations.

The current acceptance run used simulated destinations. Isolated live Sheets and Telegram failures remain unverified. The automated tests simulate those failure and reconciliation paths.
