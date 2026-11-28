# HOLUBOV Flow v0.2.1

This portfolio update refreshes the documentation and demo media for HOLUBOV Flow, a self-initiated, AI-assisted freight intake automation prototype tested locally with synthetic data. The application and integration workflow are unchanged from v0.2.0.

- The README explains the freight intake problem, the CLI and HTTP architecture, and the credential-free quick start.
- The n8n guide covers local configuration, demo acceptance, and recovery after incomplete delivery.
- The repository includes an n8n workflow screenshot and a 12-second walkthrough of the synthetic-data demo.
- Clean-snapshot checks passed all 19 automated tests on Node.js 22.23.5 and 26.7.0. The HTTP mock produced three simulated sheet rows and three notifications. Both totals stayed at three on replay.

From the repository root, run `npm test`, `npm run demo`, and `npm run demo:mock`. See the [README](https://github.com/kenxxlv/holubov-flow/blob/v0.2.1/README.md) and [verification notes](https://github.com/kenxxlv/holubov-flow/blob/v0.2.1/docs/VERIFICATION.md) for the full results and the scope of earlier live testing.
