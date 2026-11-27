# Live integration setup — local n8n

**Status:** Live integration tested locally on macOS on November 27, 2026, using n8n v2.49.8, Google Sheets API and Telegram Bot API. Use Node.js 22/24, internet access, a dedicated test Google Sheet and a private Telegram bot. No paid plan or cloud server is required for this local demo. Do not enable billing or purchase infrastructure for this exercise.

## 1. Start n8n

If Docker is already installed and running, use the official container:

```sh
docker volume create holubov_n8n_data
docker run --rm -it --name holubov-n8n -p 127.0.0.1:5678:5678 -v holubov_n8n_data:/home/node/.n8n docker.n8n.io/n8nio/n8n
```

If you prefer npm, n8n documents `npx n8n`, but npm installation is deprecated from n8n 3.0; use the Docker route for current versions, or explicitly try the 2.x line `N8N_LISTEN_ADDRESS=127.0.0.1 npx n8n@2` as a temporary local demo. Confirm the version and don't expose the port. Open http://localhost:5678 and create the local owner account if prompted. Record the version in your acceptance log.

### Tested macOS setup without Docker

The local demonstration was successfully run using Node.js 24 and n8n v2.49.8:

```sh
N8N_LISTEN_ADDRESS=127.0.0.1 npx --yes --package=node@24 -- npm exec --yes --package=n8n@2.49.8 -- n8n start
```

Open http://localhost:5678 and create a local owner account if prompted.

Keep this terminal running while using the integration demo. This is a local development setup, not a production hosting recommendation.

## 2. Dedicated sheet and credentials

Create a new Google spreadsheet called `HOLUBOV Flow — Synthetic Demo`. Rename the first tab `Requests`. Paste this tab-separated header into A1:

```tsv
id	customer	origin	destination	weightKg	email	status	createdAt
```

Do not use your Revenue OS or an actual client sheet. In n8n configure Google Sheets credentials using the official Google OAuth2 single-service setup (self-hosted requires a Google Cloud project, Sheets and Drive APIs, OAuth consent and client ID/secret, localhost redirect URI exactly as shown in n8n, and your own test user if needed). Use only a test account/file you control. Do not upload credentials anywhere else. If policy blocks OAuth, stop rather than enabling billing or changing organization security. Service account is an alternative, but not required here. Keep the sheet private and avoid parallel writers.

## 3. Telegram

Create a dedicated demo bot with @BotFather (`/newbot`); open the bot's private chat and send `/start`. Create a Telegram API credential in n8n with its token. To get your private chat ID, use a temporary Telegram Trigger listening for a message (may require HTTPS callback, so prefer local API `getUpdates` directly from your machine before any webhook is set). In Terminal, use `read -s BOT_TOKEN; echo` and paste the token at the hidden prompt; then `curl -s "https://api.telegram.org/bot${BOT_TOKEN}/getUpdates"` and inspect `message.chat.id` for your own message. Finish with `unset BOT_TOKEN`. Avoid recording this step; tokens can appear in local process arguments. Never paste tokens into chat or commit them. Use a dedicated bot not used anywhere else.

## 4. Import and configure one workflow

In n8n create a workflow and import `integrations/n8n-workflow.json` from file. There are two separate trigger branches in the same workflow. It contains no real credentials. If import version differs, recreate the six nodes manually as below.

- Both Webhook nodes: POST, paths `holubov-flow-sheets` and `holubov-flow-telegram`, Authentication = Header Auth, Respond = Using Respond to Webhook Node. Create one Header Auth credential, Name `x-flow-secret`, Value a random secret (generate locally with `openssl rand -hex 32`; paste into `.env` and credential privately). Select it in both nodes.
- Upsert request: Google Sheets credential; Sheet Within Document → Append or Update Row; choose new spreadsheet by ID and tab Requests by name. Mapping = manual; matching column `id`. Refresh columns after picking the sheet, map `id` to `{{ $json.body.row.id }}` and each of the other seven exact column names to `{{ $json.body.row.COLUMN }}`. Prefer Let n8n format / raw values if available; Node also prefixes spreadsheet formula-like strings. Keep default stop-on-error, no retry on fail. Do not enable Continue On Fail. Check the output returns a row before ACK.
- Sheets ACK: Respond to Webhook → JSON, expression `{{ { ok: true, stage: 'sheets', id: $('Sheets Webhook').first().json.body.row.id } }}`. Must be downstream of successful Google Sheets node only.
- Send summary: Telegram credential; Message → Send Message; set private test chat ID; Text `{{ $json.body.text }}`; plain text/no Markdown parse, disable attribution if offered; no automatic retry and no continue on error.
- Telegram ACK: Respond to Webhook → JSON, expression `{{ { ok: true, stage: 'telegram', id: $('Telegram Webhook').first().json.body.id } }}`. Only after successful send.

Publish/activate the workflow (this registers local production webhooks; NOT public deployment). Copy the two production URL values to `.env`. Use localhost/127.0.0.1 only; never open a tunnel. Ensure workflow execution storage is disabled or appropriately limited because headers may include the shared secret; if temporarily enabling execution logs for troubleshooting, clear them afterward and don't record them. If a timeout happens, inspect execution status in UI before replaying.

## 5. Run and verify

In project Terminal `cp .env.example .env; chmod 600 .env`, fill secret and URLs, then `npm start`. In second Terminal `npm run demo:integration`. Check actual rows and private bot messages; repeat once. Expected 3 unique rows/messages on clean run; totals unchanged on replay. For failure testing, use dedicated fresh IDs, e.g. copy first entry to `DEMO-FAIL-001` and save as a single JSON object in a temporary file. Use `curl -s -X POST http://127.0.0.1:8787/requests -H 'Content-Type: application/json' --data-binary @/path/to/request.json` (replace path). Temporarily misconfigure only the demo Sheets node/credential or Telegram chat ID, then restore. Do not alter another workflow. Check `/status`, verify sheet retry and Telegram reconciliation as described in README. Never blindly resend Telegram if delivery could already have occurred. Complete the acceptance checklist in COMMERCIAL.md.

## Official references

- n8n local install: https://docs.n8n.io/hosting/installation/npm/ and https://docs.n8n.io/hosting/installation/docker/
- Webhook: https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.webhook/
- Google OAuth: https://docs.n8n.io/integrations/builtin/credentials/google/oauth-single-service/
- Sheet operations: https://docs.n8n.io/integrations/builtin/app-nodes/n8n-nodes-base.googlesheets/sheet-operations/
- Telegram: https://docs.n8n.io/integrations/builtin/app-nodes/n8n-nodes-base.telegram/message-operations/
- Respond: https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.respondtowebhook/
