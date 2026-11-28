# Live integration setup — local n8n

For the credential-free demo, use `npm run demo:mock` from the repository root. The live path requires internet access, a dedicated Google Sheet, and a private Telegram bot. Earlier project records describe a live run on macOS with Node.js 24 and n8n v2.49.8.

## 1. Start n8n

Use a maintained, patched n8n version. The [official Docker guide](https://docs.n8n.io/hosting/installation/docker/) lists the supported images. With Docker running, start a dedicated local instance:

```sh
docker volume create holubov_n8n_data
docker run --rm -it --name holubov-n8n -p 127.0.0.1:5678:5678 -v holubov_n8n_data:/home/node/.n8n n8nio/n8n:stable
```

Open http://localhost:5678, create the local owner account, and record the n8n version. Keep the service bound to loopback. If you use npm instead, follow the [official npm guide](https://docs.n8n.io/hosting/installation/npm/) for supported versions. Use Node.js 22 or 24 for the npm-based n8n path and set `N8N_LISTEN_ADDRESS=127.0.0.1`.

## 2. Dedicated sheet and credentials

Create a new Google spreadsheet called `HOLUBOV Flow — Synthetic Demo`. Rename the first tab `Requests`. Paste this tab-separated header into A1:

```tsv
id	customer	origin	destination	weightKg	email	status	createdAt
```

In n8n configure Google Sheets credentials using the official Google OAuth2 single-service setup (self-hosted OAuth requires a Google Cloud project, Sheets and Drive APIs, OAuth consent, an OAuth client, the local redirect URI shown in n8n, and a test user where applicable). Use only a test account/file you control. Do not upload credentials anywhere else. If policy blocks OAuth, stop rather than enabling billing or changing organization security. Service account is an alternative, but not required here. Keep the sheet private and avoid parallel writers.

## 3. Telegram

Create a dedicated demo bot with @BotFather (`/newbot`); open the bot's private chat and send `/start`. Create a Telegram API credential in n8n with its token. To find the chat ID before setting a bot webhook, use Telegram’s [getUpdates method](https://core.telegram.org/bots/api#getupdates). The following Bash example reads the token privately and supplies the URL to curl via stdin. Read `message.chat.id` for your own test message. Treat the response as private.

```bash
read -r -s -p 'Demo bot token: ' DEMO_BOT_TOKEN
printf '\n'
printf 'url = "https://api.telegram.org/bot%s/getUpdates"\n' "$DEMO_BOT_TOKEN" | curl --silent --show-error --config -
unset DEMO_BOT_TOKEN
```

## 4. Import and configure one workflow

In n8n create a workflow and import `integrations/n8n-workflow.json` from file. There are two separate trigger branches in the same workflow. It contains no real credentials. If import version differs, recreate the six nodes manually as below.

- Both Webhook nodes: POST, paths `holubov-flow-sheets` and `holubov-flow-telegram`, Authentication = Header Auth, Respond = Using Respond to Webhook Node. Create one Header Auth credential, Name `x-flow-secret`, Value a random secret (generate locally with `openssl rand -hex 32`; paste into `.env` and credential privately). Select it in both nodes.
- Upsert request: Google Sheets credential; Sheet Within Document → Append or Update Row; choose new spreadsheet by ID and tab Requests by name. Mapping = manual; matching column `id`. Refresh columns after picking the sheet, map `id` to `{{ $json.body.row.id }}` and each of the other seven exact column names to `{{ $json.body.row.COLUMN }}`. Prefer Let n8n format / raw values if available; Node also prefixes spreadsheet formula-like strings. Keep default stop-on-error, no retry on fail. Do not enable Continue On Fail. Check the output returns a row before ACK.
- Sheets ACK: Respond to Webhook → JSON, expression `{{ { ok: true, stage: 'sheets', id: $('Sheets Webhook').first().json.body.row.id } }}`. Must be downstream of successful Google Sheets node only.
- Send summary: Telegram credential; Message → Send Message; set private test chat ID; Text `{{ $json.body.text }}`; plain text/no Markdown parse, disable attribution if offered; no automatic retry and no continue on error.
- Telegram ACK: Respond to Webhook → JSON, expression `{{ { ok: true, stage: 'telegram', id: $('Telegram Webhook').first().json.body.id } }}`. Only after successful send.

Publish/activate the workflow (this registers local production webhooks; NOT public deployment). Copy the two production URL values to `.env`. Use localhost/127.0.0.1 only; never open a tunnel. Ensure workflow execution storage is disabled or appropriately limited because headers may include the shared secret; if temporarily enabling execution logs for troubleshooting, clear them afterward and don't record them. If a timeout happens, inspect execution status in UI before replaying.

## 5. Run and verify

From the repository root, copy the template to `.env` on first setup and restrict its permissions:

```sh
cp .env.example .env
chmod 600 .env
```

Fill in the local webhook URLs and the generated shared secret, then run:

```sh
npm start
```

In a second terminal, from the same directory:

```sh
npm run demo:integration
npm run demo:integration
curl -s http://127.0.0.1:8787/status
```

If you changed `PORT`, set `FLOW_LOCAL_URL` to the matching loopback URL when invoking the demo client and use that port for `curl`. On fresh state, expect three unique accepted requests, one duplicate, one conflict, and two invalid submissions. Verify three rows and three notifications. The second pass should have four duplicates, one conflict, and two invalid submissions, with both destination counts unchanged. Record what you actually observe.

## 6. Read status and recover delivery

| HTTP status | Meaning |
| --- | --- |
| 201 | New request, both destinations acknowledged |
| 200 | Identical replay, both destinations acknowledged |
| 409 | Same ID with different normalized data |
| 422 | Invalid request |
| 503 | Saved locally, delivery incomplete |

Check `/status` after a 503. An external action may already have completed. After checking for in-flight n8n executions, resubmit the identical request to resume a pending Sheets upsert. Telegram delivery marked `uncertain` requires checking the private chat for the request ID. Confirm delivery with the example below. Only change the action to `retry` after verifying the message is absent and the original execution has finished.

```sh
curl -s -X POST http://127.0.0.1:8787/reconcile \
  -H 'Content-Type: application/json' \
  -d '{"id":"DEMO-001","action":"delivered"}'
```

Use fresh synthetic IDs for controlled failure tests, or run the simulated failure cases with `npm test`. Stop the server with Ctrl+C. After an unclean shutdown, remove the stale `integration-output/.lock` only after verifying the process has stopped. For a clean integration run, pair fresh local demo state with fresh private test destinations.

## Official references

- n8n local install: https://docs.n8n.io/hosting/installation/npm/ and https://docs.n8n.io/hosting/installation/docker/
- Webhook: https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.webhook/
- Google OAuth: https://docs.n8n.io/integrations/builtin/credentials/google/oauth-single-service/
- Sheet operations: https://docs.n8n.io/integrations/builtin/app-nodes/n8n-nodes-base.googlesheets/sheet-operations/
- Telegram: https://docs.n8n.io/integrations/builtin/app-nodes/n8n-nodes-base.telegram/message-operations/
- Respond: https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.respondtowebhook/
