# Zuse Evals

Historical evaluation and observability dashboards for the December 2026 Harbor runs. This is a local project. It uses the sibling Zuse checkout as a read-only data source. No NVIDIA key, model execution, or live application connection is needed.

## Open the results

Open [index.html](./index.html) in a browser for the self-contained snapshot. Click a task square or table name to see the attempt history. Use the four links at the top for Langfuse. These links include the evaluation date range. The Langfuse default time window may exclude the run.

For the native dashboards, start Docker Desktop and run `docker compose up -d` here if the containers are stopped. Open [local Langfuse](http://127.0.0.1:3210) and sign in as `owner@zuse.local`. The password is the value of `LANGFUSE_INIT_USER_PASSWORD` in the private .env file. Open the dashboard links again after signing in if redirected to the projects page.

In PowerShell, copy just the local password with this command.

```powershell
(Get-Content .env | Where-Object { $_.StartsWith('LANGFUSE_INIT_USER_PASSWORD=') }).Split('=',2)[1] | Set-Clipboard
```

Keep .env private and backed up with the persistent volumes. It includes the initialization credentials and encryption key. Use `docker compose stop` to free memory without deleting data. This stack binds only to loopback on 3210 and 9090. It is intended for one local machine.

## What the numbers mean

- Evaluation overview shows 73 of 90 planned tasks solved. The 90 selected tasks consist of 88 original results plus both corrected pytest attempts. All planned tasks remain in the resolution denominator.
- Agent efficiency includes cached input. The Django timeout uses partial token counts from saved events. Its summary lacks token totals. Requests include HTTP retries. Tool calls and tool errors are Harbor summary counters. A tool result event may be missing for an interrupted call.
- Reliability uses all 92 attempts. That preserves 25 HTTP 429s on the two superseded pytest attempts and five on scikit-learn-12471. Limiter wait includes admission delays. A 429 alone does not imply task failure.
- Failure analysis separates 14 failed verifications, one timeout and two unusable verifiers. Harbor recorded a zero for pytest-11148 even though pytest could not start. The dashboard flags that and the missing Astropy reward as verifier errors, so 88 verifications are usable. Original rewards remain in trace outputs. The resolved score is omitted for verifier errors. The solved indicator counts any unsolved item as zero for overall resolution.
- Original and rerun experiments have different verifier setup. This is a diagnostic view, not an independent repeat of all 90 tasks. Environment eval contains the selected results. Environment superseded contains two original pytest attempts. Include both for reliability.

## Reproduce on a new local installation

Use Docker Compose v2 or newer and Node.js 22.19+ in this directory with ports 3210 and 9090 free. The compose file is adapted from the [official template](https://github.com/langfuse/langfuse/blob/main/docker-compose.yml) with the AI gateway omitted. It was tested with Langfuse OSS 4.101.0. The [dashboard API](https://langfuse.com/docs/metrics/features/custom-dashboards) is marked unstable.

1. Run `node init.mjs` once to generate a private .env. It leaves an existing file untouched.
2. Run `docker compose up -d`. Wait for [health](http://127.0.0.1:3210/api/public/health) to respond and project initialization to finish.
3. The default data directory is `../zuse-code/evals/runs`. Set ZUSE_RUNS to override. It must contain the complete folders 20261217T113338Z-22aaaa61 and 20261219T075116Z-4fa6c786 including combined-results.json and the per-trial agent logs.
4. Run `node import.mjs`. It posts sanitized OTLP observations, dataset items and scores only to the local API. Allow ingestion to settle, then run `node dashboards.mjs`, `node build.mjs` and `node verify.mjs`. The last step checks all widget queries, experiment sizes, token counts and scores. A fresh database needs a fresh .cache/import.log journal. Do not discard that journal on an existing database.
5. Optional UI checks use the existing Playwright installation in the sibling Zuse checkout. Run `node check-snapshot.mjs` and `node check-ui.mjs` to inspect the snapshot and dashboard screens.

The importer is scoped to these two runs. It uses deterministic identifiers and original timestamps. Completed attempts are skipped on subsequent imports. The dashboard script reuses existing dashboards and widgets by name. This project contains no automated benchmark scheduling or production instrumentation.

## Data boundaries

The local traces contain task IDs, outcomes, timing, usage counters, model version, tool names and verification summaries. No raw prompts, assistant reasoning, model completions, command arguments, files, hidden tests or tool output are exported. The offline snapshot embeds sanitized metadata and local links. No credentials are embedded in it. The dashboard shows historical times, not the time of import.
