# Commercial demo — learning, evidence and sales

## Six-hour practice budget (360 minutes)

1. 60 min: run original tests, trace validate/processBatch, predict sample outcomes; change a single field and explain duplicate vs conflict.
2. 75 min: run integration tests and mock demo; trace `openIntake` and persistence, explain HTTP statuses and uncertain send; add one test yourself.
3. 90 min: configure n8n, dedicated Google Sheet, private Telegram bot, test credentials. If setup exceeds timebox, stop and document blocker, do not buy infrastructure.
4. 75 min: execute real happy path/replay, invalid/conflict cases and controlled failure checks. Inspect state and recover; capture redacted evidence.
5. 60 min: record, update verification status, publish code to a private GitHub repo first, then make public only after review; prepare case and send one tailored commercial offer yourself.

## Acceptance checklist

Local verification: November 27, 2026.

- [x] Node.js and n8n versions recorded.
- [x] All 19 automated tests passed.
- [x] Dedicated Google Sheet and private Telegram bot configured.
- [x] Initial batch: 7 submissions, 3 accepted, 1 duplicate, 1 conflict, 2 invalid.
- [x] Three spreadsheet records and three Telegram notifications observed.
- [x] Batch replay: 4 duplicates, 1 conflict, 2 invalid; local registry unchanged.
- [x] Invalid requests rejected with HTTP 422.
- [x] Conflicting request rejected with HTTP 409.
- [x] Persistent state retained after Node.js restart.
- [x] Controlled n8n outage: HTTP 503; request retained locally.
- [x] Delivery recovered after service restoration and identical resubmission.
- [x] Final registry: 4 unique requests, all marked as sent.
- [ ] Visually confirm final spreadsheet and Telegram counts after replay.
- [ ] Independent Google Sheets failure tested live.
- [ ] Independent Telegram failure and reconciliation tested live.
- [ ] Prepare redacted demonstration evidence.
- [ ] Publish reviewed source to a private GitHub repository.

Independent downstream failure scenarios are covered by
automated tests with simulated services, but have not
been independently verified against live external APIs.

## 75-second screen recording plan

0–10s: title, business problem (manual freight intake). 10–25s: show n8n workflow and synthetic sample file. 25–40s: run demo, show accepted/duplicate/conflict/invalid terminal results. 40–55s: show actual dedicated Google Sheet and Telegram summary (only after live verified). 55–65s: repeat execution, counts unchanged. 65–75s: briefly show failed delivery/reconciliation or automated test output. End with 'Self-initiated demo · synthetic data'. If live not done, label everything downstream simulated and don't imply real integration.

## Case study — HOLUBOV Flow

### Freight Intake Automation

- **Project type:** Self-initiated technical demonstration
- **Role:** Product Designer / AI-assisted Developer
- **Technology:** JavaScript, Node.js, n8n, REST API, Google Sheets, Telegram Bot API

### Business problem

Logistics teams often receive repetitive freight requests that require manual data entry, validation, duplicate detection and communication between operational tools.

### Solution

I used an AI-assisted development workflow to build and test a lightweight request-processing prototype that validates incoming data, identifies duplicates and conflicting records, maintains persistent delivery state, and connects operational workflows to Google Sheets and Telegram.

### Verified results

- 19/19 automated tests passed.
- Real Google Sheets and Telegram integrations tested locally.
- Seven submissions processed during the initial integration demonstration.
- Three unique valid requests successfully delivered.
- Duplicate, conflicting and invalid submissions correctly identified.
- Persistent application state retained after a server restart.
- A fourth request retained during a controlled n8n outage.
- Successful delivery recovery after service restoration and identical resubmission.
- Four unique requests in the final local registry, all marked as delivered to both destinations.

### Project boundaries

This is a self-initiated demonstration using synthetic data, not commissioned client work. It demonstrates functional automation capabilities but does not claim production readiness, guaranteed exactly-once external delivery, measured cost savings or customer ROI.

## Commercial offer (English)

**Workflow Automation Pilot — from $350**

For logistics teams and service businesses receiving repetitive requests from forms, emails or spreadsheets. I can map one existing intake workflow, implement validation and duplicate checks, route approved records to a shared tracker and send concise notifications to the responsible team. The pilot includes one source, one tracker, one notification channel, a controlled test dataset, error handling, a handover guide and one review session. Actual integrations, access and production requirements are agreed before implementation. Typical test pricing: $350–600 for narrowly scoped pilots; custom CRM/document workflows quoted separately. No guarantee of time savings until the current process is measured. Client-owned accounts and subscriptions excluded. Production hardening and ongoing support are separate scope.

**Discovery questions:** Where do requests arrive? How many per week? What makes a request invalid or duplicate? Which tool is the source of truth? Who needs which notification? What happens when a handoff fails? What must remain private?

**GitHub:** `git init; git add .; git diff --cached --stat; git status` then inspect staged files for secrets; commit with `git commit -m 'Extend intake with webhook delivery and recovery tests'`. Create your own empty repository and follow GitHub push instructions. No remote repo is created here. No license selected on your behalf.
