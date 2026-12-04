## 2026-12-04 — Reclaim disk from unused packages and record the disk accounting

**npm download cache cleared.** `npm cache clean --force`: 935.1 MB -> 1 MB.

**11 unreferenced global npm plugin packages removed**, 1032 MB reclaimed. None of them was referenced by any config, plugin or tool; the only matches were `package-lock.json` entries. Opencode loads exactly four plugins, all from the local `plugins/` directory (`ecc`, `opencode-apify`, `opencode-firecrawl`, `opencode-tavily`).

```
opencode-adaptive-thinking     58.8 MB     opencode-plan-manager      75.9 MB
opencode-agent-skills          431.8 MB     opencode-research-papers    54.3 MB
opencode-autotitle             183.9 MB     opencode-semantic-anchors   57.0 MB
opencode-background-agents      52.5 MB     opencode-sessions            4.8 MB
opencode-browser                52.5 MB     opencode-workaholic          7.8 MB
opencode-devcontainers          52.8 MB
```

The global npm tree went from 2786.2 MB to 1753.9 MB. `C:\Users\james\node_modules` and `~/.cache/opencode/npm` were already absent.

**Redundant platform binary removed.** `@opencode/cli` ships both `cli-windows-x64` and `cli-windows-x64-baseline` as optional dependencies and copies one into `bin/opencode.exe`. The hash of `bin/opencode.exe` matches `cli-windows-x64`, so the `cli-windows-x64-baseline` copy (257.5 MB) was unused and was deleted. `opencode --version` and `opencode mcp list` verified afterwards.

### Disk accounting

C: free went from 79.97 GB at the start of the cleanup work to 71.03 GB. The movement is accounted for:

| change | effect on C: |
| --- | --- |
| `pagefile.sys` auto-expanded from roughly 9 GB to 18 GB | -9 GB |
| new `@opencode/cli` 2.4.4 binary in `bin/` | -0.26 GB |
| npm download cache cleared | +0.92 GB |
| 11 unused global plugin packages removed | +0.98 GB |
| redundant `cli-windows-x64-baseline` removed | +0.25 GB |

The pagefile is the bulk of it. Windows expanded it under the memory pressure of the earlier 65-process / 3.4 GB MCP explosion. It is system-managed (`AutomaticManagedPagefile: True`, no explicit `Win32_PageFileSetting`), with 8.2 GB of 15.3 GB RAM free and commit at 9.51 GB of a 33.33 GB limit now, so Windows will shrink it on its own; it is not forced down here because shrinking a pagefile under live load risks out-of-memory failures.

The WSL virtual disk `ext4.vhdx` is 21,677 MB against 18 GB used inside the filesystem. The guest sees 1007 GB with 939 GB free, so the dynamic VHDX is near its high-water mark rather than holding reclaimable slack. Compacting it requires `wsl --shutdown` plus `diskpart compact vdisk` with elevation, and this session does not run elevated.

### Final latency on 2.4.4

`opencode run --model nvidia/minimaxai/minimax-m3.1-flash "Reply with exactly: OK"`:

```
warm  D:\Projects general       4.23 s
cold  new folder (home)         5.46 s
warm  new folder                3.17 s
cold  Documents (home)          6.75 s
cold  C:\Users\james           13.79 s
```

The home directory root is the slowest because it holds roughly 100 loose files and 20 top-level directories to snapshot and watch, but it is still an order of magnitude faster than the 180 s timeout it produced before the ignore fix.

## 2026-12-04 — Upgrade to 2.4.4 and remove dead plugins

**Upgrade:** `@opencode/cli` 2.4.3 → 2.4.4 via `npm install -g @opencode/cli@2.4.4` (no leftover trash, `bin/opencode.exe` 266 MB → 257.5 MB, new SHA-256 prefix `09325DEC`). Relevant fixes in this patch:

- Retries in-flight MCP tool calls that were aborted by a concurrent session-expiry reconnect (#67852)
- New experimental `mcp_resilience` flag behind the feature flag, plus Code Mode durability improvements (#62756, #67628, #67411)
- Cancels piped stdin waits on abort in `opencode run` (#65910)
- Fixes loopback URL detection for `localhost.`, unbracketed `::1` and non-IPv4 `127.*` hostnames (#67420) — relevant to the FCC proxy on `127.0.0.1:8082`
- Stops auto-unarchiving archived sessions when sending prompts, commands, skills or shell calls (#67365)
- Preserves permission-denial reasons through tool error wrappers (#67420)

**Dead plugins removed.** `opencode-agent-skills` 0.7.0 exports only a named `SkillsPlugin` const, not the V2 default export with an id and effect or setup function, so it has failed to load since 2026-10-29 and produced `PluginModule.LoadError` on every attempt. 0.7.0 is still the latest published version, so there is no upgrade that fixes it. Archived to `archive/plugins/opencode-agent-skills.2026-12-04/` rather than deleted. Its heavy dependencies (`@huggingface/transformers`, `onnxruntime-node`, `onnxruntime-web`) were already removed earlier in the session.

`plugins/src/` was an orphan duplicate of that plugin's source tree, referenced by nothing. Archived to `archive/plugins/orphaned-src.2026-12-04/`.

`plugins/lib/` was kept: `tools/changed-files.ts` and `dist/tools/changed-files.js` both import `plugins/lib/changed-files-store.js` at runtime.

The global plugins directory now loads exactly four plugins: `ecc`, `opencode-apify`, `opencode-firecrawl`, `opencode-tavily`.

**Idle-location unload verified.** With `experimental.location_idle_timeout` set to `10 minutes`, two fresh folders each spawned their own set of 4 non-poolable MCP servers. Measured over 12 minutes of inactivity:

```
baseline (3 locations)        : 13 processes, 734 MB
after opening 2 new folders   : 21 processes, 1360 MB   (+8, exactly 2 x 4)
t+9 min                       : 17 processes, 1020 MB   (first location unloaded)
t+10 min                      : 13 processes,  736 MB   (second location unloaded)
t+11 min                      :  5 processes,  164 MB   (the remaining idle ones too)
final                         :  5 processes,  164 MB   0 of the 8 new PIDs alive
```

The `location services evicted` log event confirms the mechanism. The per-directory MCP process leak is now self-healing instead of permanent.

## 2026-12-04 — Fix the multi-minute startup lag and make idle locations self-unload

Two independent causes of opencode lagging, both measured and fixed.

### 1. The git snapshot was walking the entire home profile (62.9 s per session)

`C:\Users\james` is a git clone of this repo. Opencode resolves its git root by walking up from the working directory, so any session started in a folder under the home profile (Documents, Desktop, Downloads, ...) made the snapshot run `git ls-files --others --exclude-standard` over the whole profile. That is ~100 GB and 548,530 untracked files, including the `AppData`, `Local Settings` and `Application Data` junctions that re-expose AppData three times over. Measured directly:

```
git -C C:\Users\james ls-files --others --exclude-standard   ->  62.87 s, 548530 files
```

The walk also hit `AppData\Local\AMD\DxCache\*.bin` and died on `Permission denied`, so the snapshot never completed.

**Fix:** the profile-wide ignore went into `C:\Users\james\.git\info\exclude`, not `.gitignore`. That file is local to the clone and is never committed. A `.gitignore` entry would have been wrong: this clone shares its remote with `~/.config/opencode`, so a committed `*` rule would have started ignoring everything in the real config repo as well. `C:\Users\james\.gitignore` is unchanged (`node_modules/`, `*.log`).

After the fix the same command returns in 0.14 s and lists 2 files instead of 548,530. All 10 tracked files remain tracked, and the real config repo is unaffected.

End-to-end effect on `opencode run`:

| working directory | before | after |
| --- | --- | --- |
| new folder under the home profile | timed out at 180 s | 5.85 s |
| `C:\Users\james\Documents` | timed out at 180 s | 4.94 s |
| `D:\Projects general` | 4.66 s | 4.66 s |

No `failed to capture snapshot` warning appears after the fix; the last one in the log predates it.

### 2. Idle project locations kept their MCP servers forever

The background service holds one set of MCP server processes per project location it has ever seen, and the four non-poolable local servers (playwright, chrome-devtools, duckdb, semantic-scholar) cannot be pooled because they use MCP SDK 1.x and cannot negotiate the 2026-07-28 revision pooling requires. Each new folder therefore added 4 permanent processes, ~230 MB.

`experimental.location_idle_timeout` is the supported knob for this. Set to `10 minutes` in the global config, so a location with no session activity unloads its services and releases those processes instead of holding them until the service is restarted. Resolved value confirmed as `600000 millis`.

### 3. GitHub PAT removed from a plaintext remote URL

`C:\Users\james\.git\config` contained a `github_pat_...` token embedded in the `origin` URL:

```
https://git:github_pat_***@github.com/jamesmutegeki/Opencode.git
```

The remote is now the plain `https://github.com/jamesmutegeki/Opencode.git` URL, matching the config repo, and `git ls-remote origin` still authenticates (exit 0) through the credential manager. There is no `.git-credentials` file and no global `credential.helper`, so the token existed only in that URL. **The token should still be rotated**, since it was stored in plaintext and has been exposed.

## 2026-12-04 — Make the FCC proxy survive WSL idle shutdown

The FCC proxy (free-claude-code on `http://127.0.0.1:8082`) kept dying even though its systemd unit was enabled and the user manager had linger enabled. Two causes, both fixed:

1. **WSL tore the distro down ~20-30 s after boot.** With no `wsl.exe` client session attached, WSL shut the distro down and the `fcc-server.service` unit went with it. The `systemd` journal showed the unit being stopped cleanly seconds after every start. The fix is a long-lived `wsl.exe -d Ubuntu -u root -- sleep infinity` client session that holds the distro open. Verified: with the keepalive present the proxy still answered `200` in 76 ms after 100 s of idle, well past the 60 s idle timeout; without it the service was stopped within ~20 s.
2. **The autostart task was logon-only and battery-blocked.** Once the proxy died it was never restarted. The task now also repeats every 10 minutes, allows starts on battery, does not stop on battery, has `StartWhenAvailable`, and restarts up to 2 times on failure.

The keepalive lives in its own task, `FCC proxy keepalive (WSL)`, rather than as a child of the health check. The health check (`FCC proxy autostart (WSL)`) runs `scripts/start-fcc-proxy.ps1`, which verifies the proxy answers and boots the distro if it does not. Splitting them matters: when the keepalive was spawned from inside the health-check script, the task scheduler waited on the never-exiting child and the task never completed.

New in this repo:
- `scripts/start-fcc-proxy.ps1` — the health check, installed to `%USERPROFILE%\.local\bin\start-fcc-proxy.ps1`
- `scripts/register-fcc-proxy-tasks.ps1` — registers both tasks, installs the health check, idempotent and safe to re-run

Verified:
- `http://127.0.0.1:8082/admin/api/status` → 200 in 76-119 ms; `/v1/models` → 200
- `systemctl --user is-active fcc-server.service` → `active` inside WSL
- Both tasks registered: keepalive `Running`, health check `Ready` with a 10-minute repetition trigger
- Re-running the registration script is idempotent and leaves the proxy up
- The repo copy and the installed copy of the health script are byte-identical (SHA-256 `58D16158...`)

## 2026-12-03 — Unify global config, restore all MCP servers, cut MCP process count 13×

One config now applies from every folder, all 11 MCP servers are restored, and the MCP process count dropped from 65 (3.38 GB) to 5 (335 MB).

**Config unification.** `opencode debug config` showed the global file was being overridden from many cwds. Removed every shadowing config (archived, not deleted, under `archive/`):

- `C:\Users\james\opencode.jsonc` — V1-shaped, held 8 MCP servers that could never load
- `C:\Users\james\.opencode\opencode.json` — overrode the global config for every cwd under the home dir
- `C:\Users\james\.opencode\src\tools\opencode.json` — forced `opencode/deepseek-v4-flash-free`
- `C:\Users\james\Opencode\opencode.jsonc` — second copy of the V1 server set
- `C:\Users\james\ECC\.opencode\opencode.json` — ECC-only overrides
- `C:\Users\james\AGENTS.md`, `C:\Users\james\CLAUDE.md` — home-root instruction files that only loaded under the home dir
- `C:\Users\james\.config\opencode\profiles\ws\` — unused profile

Also archived dead plugin config whose plugins are not installed and which `opencode.exe` never references by filename: `dcp.jsonc`, `ocx.jsonc`, `smart-title.jsonc`, `smart-voice-notify.jsonc`, `opencode-mem.jsonc`, `kdco-notify.json`, `tui.json`. And three launchers in `.opencode\src\tools` that forced `OPENCODE_CONFIG_CONTENT`: `opencode (2).bat`, `opencode (2).json`, `opencode-Mr-James.ps1`.

**MCP servers restored** in V2 shape under `mcp.servers` in `opencode.json`: context7, firecrawl, exa, gh_grep, supabase, playwright, chrome-devtools, github, plus the existing semantic-scholar and duckdb. `apify` comes from the `opencode-apify` plugin.

**Process-count fix.** The 65-process explosion was three separate causes:

1. `chrome-devtools` ran via `npx -y`, which spawned a 4-process chain per connection. Replaced with a global install invoked directly through `node`.
2. Each directory opened in the background service spawned its own copy of every non-poolable local MCP server. Added `pool: true` to every server, a fixed `cwd` of `~` for local servers (required for pooling), and `protocol: "legacy"` on the six servers that only speak pre-2026-07-28 revisions, which also removes the wasteful discovery probe that produced the `server-discover-probe-1` transport errors. `github` now pools to a single shared process across all directories.
3. Removed 1.52 GB of dead packages from `~/.config/opencode/node_modules`: four Linux `@opencode/cli-linux-*` binaries and two Linux `@oven/bun-*` binaries on a Windows host, a duplicate `@opencode/cli`, and the `onnxruntime-node` / `onnxruntime-web` / `@huggingface/transformers` stack whose only consumer is the `opencode-agent-skills` plugin that fails to load under V2.

Also deleted the 929 MB `_npx` cache, now that no MCP server launches through `npx`.

Verified:
- `opencode debug config` from `D:\Projects general`, `C:\Users\james`, `C:\Users\james\Documents`, `C:\Users\james\ECC`, `D:\`, `C:\Users\james\Opencode`, `C:\Users\james\.opencode\src\tools` and `C:\Users\james\Desktop` all resolve to the single config `C:\Users\james\.config\opencode\opencode.json`, with model `nvidia/minimaxai/minimax-m3.1-flash` in every case.
- `opencode mcp list` reports all 11 servers connected.
- MCP processes fell from 65 (3376.7 MB) to 5 (283.1 MB) after a service restart.
- `opencode debug agents` returns the same 35 agents from `D:\Projects general` and `C:\Users\james\ECC`; ECC contributed no unique agents or commands.
- C: free space rose from 79.11 GB to 79.97 GB.

**Known issue, not fixed.** The background service (`opencode serve --service`) keeps a directory context per folder it has ever seen, and each context holds its own copy of the four non-poolable local MCP servers. Opening 8 new folders added 32 permanent processes (2.3 GB) that did not release after the client exited. `opencode --standalone` does not touch the shared service and leaks nothing; `opencode service restart` reclaims everything. `pool: true` cannot fix this for the four legacy local servers because they use MCP SDK 1.x and cannot negotiate the 2026-07-28 revision that pooling requires.

## 2026-12-03 — Add postamble rule to AGENTS.md

Added two rules to Section 7 (Communication) so replies close the same way every time:

1. **Postamble rule**: close every substantive reply with a short, precise summary of what changed and how it was verified, naming file paths, commands, and measured numbers, without restating the reasoning.
2. **Output exception**: skip the postamble when the reply is the requested output itself (deliverable text, file contents, code, a reformatted artifact); deliver the output and stop.

Verified:
- `C:\Users\james\.config\opencode\AGENTS.md` loads into the live session and the two new rules take effect.


## 2026-12-03 — Repair default model and MCP server startup in opencode.json

1. **Default model**: switched from `fcc/sonnet-4` to `nvidia/minimaxai/minimax-m3.1-flash`. The `fcc` provider targets `http://127.0.0.1:8082/v1`, which had no listener, so each request retried 11 times over 84.4 s and then failed with ECONNREFUSED.
2. **MCP launchers**: replaced `npx -y` with direct `node` invocations of globally installed packages (`@xbghc/semanticscholar-mcp`, `duckdb-mcp`), dropping two npm-resolution wrapper processes per server and the cold-start re-download.
3. **FCC model list**: refreshed the `fcc` provider entries to the current `anthropic/opencode_zen/*` model IDs.

Left deliberately unchanged:
- The `fcc` provider block itself. It is functional again now that the FCC proxy runs as a supervised systemd service, so it was kept rather than deleted.

Verified:
- `opencode mcp list` reports apify, duckdb and semantic-scholar connected, with zero npx wrapper processes running.
- `opencode run` against the new default returned OK in 4.15 s, 2.27 s and 41.13 s across three runs.
- `duckdb-mcp` initializes under Node 26 and answers a tool call. It was installed with `--target=22.13.0` because DuckDB 1.4.4 publishes no prebuilt binary for the Node 26 ABI, and the binding is N-API so it loads regardless.


## 2026-11-08 — Fix agent halting, execution stalls, and tool timeouts

Addressed repeated hangs where OpenCode and Claude Code would announce actions in text (e.g., "Now let me check the sizes...") and halt without executing tools, as well as command timeouts (120000 ms):

1. **Anti-Stall & Continuous Execution rules added to `AGENTS.md`**:
   - Forbids plain-text intent statements ("Let me do X", "I will now check Y") without emitting the tool call in the exact same turn. When agents emit text without tool calls, runtime harnesses interpret `finish_reason: "stop"` as yielding control to the user.
   - Mandates continuous autonomous execution for diagnostic, inspection, and repair workflows until completion before returning to prompt.
   - Directs agents to specify higher `timeout` parameters for long-running commands (builds, tests, indexing) instead of relying on the default 120,000 ms tool cutoff.
   - WSL cross-filesystem efficiency: instructs agents never to run recursive tools (`du`, `find`) across `/mnt/c` or `/mnt/d` via the slow WSL 9P filesystem bridge; use native `powershell.exe` interop instead.
   - Clarified Section 2 so agents do not misinterpret "pause and ask" as a reason to stall on read-only exploration and diagnostics.

2. **Fixed Windows OpenCode PATH wrapper conflict**:
   - `C:\Users\james\.opencode\src\tools\opencode.ps1` and `opencode.bat` were shadowing the real npm executable in User PATH and attempting to invoke a non-existent binary (`.../opencode-ai/bin/opencode.exe`) while force-injecting `deepseek-coder` overrides.
   - Rewrote both wrappers to transparently proxy to the official OpenCode 2.x binary at `C:\Users\james\AppData\Roaming\npm\node_modules\@opencode\cli\bin\opencode.exe`.

3. **Mirrored policy to Claude Code in WSL**:
   - Appended identical Anti-Stall, Continuous Execution, and Cross-Filesystem rules to `~/.claude/CLAUDE.md`.

Left deliberately unchanged:
- The provider model in `~/.claude/settings.json` (`nemotron-3-ultra-550b-a55b`) is documented as a key latency contributor (~13.8 tok/s, 2m+ generation times); user instructed to switch models for high-throughput coding if needed.

Verified:
- `opencode --version` runs cleanly and outputs `opencode v2.2.1`.
- `opencode debug config` validates without errors.

## 2026-10-29 — Fix opencode startup: v2 config schema, plugin loading, unauthenticated MCP

opencode 2.2.1 refused to run. Three independent causes, all fixed:

1. **Provider block was invalid for the v2 schema.** `provider.opencode` used the v1
   shape (`npm` + `options` + `models` as plain strings). opencode logged
   `$.provider.opencode kind=invalid` and skipped the whole block, so no models were
   ever available. Rewritten as `providers.fcc` with `package: "@ai-sdk/anthropic"`,
   `settings.baseURL/apiKey`, and `models` as objects carrying `modelID`.
   `npm: "@ai-sdk/openai-compatible"` was also wrong on its own: it calls
   `/v1/chat/completions`, which the FCC proxy does not serve (404). `@ai-sdk/anthropic`
   talks to `/v1/messages`, which does work.

2. **Plugin activation abort.** `plugins[]` listed 13 v1-API packages, and
   `~/node_modules` held 14 more; opencode 2.x auto-loads every `opencode-*` package
   from the project's `node_modules`. All export the old plugin signature, so each
   raised `Plugin must export a default definition with an id and an effect or setup
   function`, and opencode failed the whole location with
   `ServiceUnavailableError: Location plugins did not finish activating`.
   `plugins` is now `[]` and the v1 packages were moved to
   `~/archive/node_modules.opencode-v1/`. Re-install only v2-compatible plugins.

3. **Unauthenticated MCP server.** `supabase` is set to `"enabled": false`; its OAuth
   flow 404s on every start and stalls startup.

Also fixed in this change:

- `default_agent` was `build-orchestrator`, which does not exist; set to `build`.
- Added `"model": "fcc/sonnet-4"` so a default model exists.
- `~/.cache/opencode/npm` (77 cached plugin packages) and
  `~/.cache/opencode/packages` (53) were archived, not deleted, to
  `~/.cache/opencode/*.disabled-20261029`.

Restored / superseded files preserved under `archive/`:

- `archive/opencode.json.pre-2026-10-29.bak` — the broken v1 config.
- `archive/opencode.json.2026-10-27.bak` — previous backup.

Security: `.env` was tracked in git and contains real-looking
`ANTIGRAVITY_API_KEY` / `IEEE_XPLORE_API_KEY` / `SEMANTIC_SCHOLAR_API_KEY` values.
It is now untracked and listed in `.gitignore`. **Those keys are still in the history
of this repo and should be rotated.** No history rewrite was attempted.

Left deliberately unchanged:

- The 70+ skills and agent definitions in `opencode.json` — they are `agent` (v1 key),
  which v2 still accepts as deprecated without error.
- `~/opencode.jsonc` (home-level project config) was updated separately in the home
  checkout: removed the 10 v1 plugins and converted the ollama `provider` block to
  `providers`.
- `~/opencode.json`, the broken archive referenced in AGENTS.md, was moved to
  `~/archive/config/opencode.json.archive`; it must never sit in a directory opencode
  is started from.

Verified: `opencode run` answers and executes tools (~10s) from a project directory.
Note that running opencode **in `$HOME` itself** is slow (12 MCP servers boot and the
git snapshot walks the entire home tree); use a project directory.
