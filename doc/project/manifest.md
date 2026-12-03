# Project manifest

A project root contains `manifest.json`.

## Example

```json
{
  "name": "fixture",
  "version": "0.2.0",
  "defaultEntry": "app",
  "entryEnvVar": "FIXTURE_ENTRY",
  "entries": {
    "app": "src/app.copl",
    "tool": "src/tool.copl"
  },
  "assets": {
    "logo": "assets/logo.png",
    "web/index.html": "assets/web/index.html"
  },
  "defaultWorkers": 2,
  "workersEnvVar": "FIXTURE_WORKERS",
  "linkerFlags": ["-lm"],
  "cc": "cc"
}
```

## Fields

| Field | Meaning |
| --- | --- |
| `name` | Optional project name |
| `version` | Optional project version |
| `defaultEntry` | Entry name used when no environment override is set |
| `entryEnvVar` | Optional environment variable selecting an entry |
| `entries` | Map of entry name to source file |
| `assets` | Optional map of asset name to embedded file path |
| `defaultWorkers` | Positive default worker count |
| `workersEnvVar` | Optional environment variable overriding worker count |
| `linkerFlags` | Extra linker flags |
| `cc` | C compiler executable |

## Project layout

```text
manifest.json
src/        local.* imports
modules/    project module overrides
build/      emitted C11 and compiled binaries
assets/     optional static assets referenced by manifest.assets
```

## Assets

`assets` is optional. Keys are case-sensitive UTF-8 asset names and must not
contain NUL. Values are non-empty paths resolved from the project root. Targets
must be regular files.

Asset bytes are embedded into generated C and exposed through `copl.assets`.
See `doc/project/assets.md` and `doc/modules/copl/assets.md`.

## Entry selection

1. If `entryEnvVar` is set and non-empty, its value selects an entry.
2. Otherwise `defaultEntry` is used.
3. `--entry <name>` overrides both for a CLI invocation.

If `entryEnvVar` names an unknown entry, startup fails with a clear error.

## Import roots

- `import local.*` resolves under `<project>/src/`.
- Other imports resolve under `<project>/modules/` and then roots from
  `$COPL_PATH`, which may include global module directories.
- Imports resolve by file only, never by namespace alone.
- The last import segment names a `.copl` file.

## Workers

`defaultWorkers` must be a positive integer. `workersEnvVar`, when set to a
positive integer, overrides the default. Invalid values fall back to the
default.
