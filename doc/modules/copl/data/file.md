# `data::DataFile`

## Purpose

Convenience wrapper that selects a codec from a `DataFormat`, parses text, and
reads or writes files.

## Import

```copl
import copl.data.file;
```

## API

```copl
new DataFile(DataFormat format)

DataFormat dataFormat()
DataValue? parseText(std::String text)
std::String writeText(DataValue value)
std::String writePretty(DataValue value)
DataValue? readFile(std::String path)
bool writeFile(std::String path, DataValue value)

static DataFormat detectFormat(std::String path)
static DataValue? load(std::String path, DataFormat format)
static DataValue? loadAuto(std::String path)
static bool save(std::String path, DataValue value, DataFormat format)
```

## Format detection

| Extension | Format |
| --- | --- |
| `.json` | `Json` |
| `.jsonc` | `Jsonc` |
| `.json5` | `Json5` |
| `.ndjson`, `.jsonl` | `Ndjson` |
| `.yaml`, `.yml` | `Yaml` |
| `.toml` | `Toml` |
| `.xml`, `.svg` | `Xml` |
| `.hcl`, `.tf`, `.tfvars` | `Hcl` |
| `.csv` | `Csv` |
| `.tsv` | `Tsv` |
| `.ini` | `Ini` |
| `.env`, `.env.local` | `Env` |
| `.properties` | `Properties` |

Unknown extensions return `DataFormat.Unknown`.

## Notes

- `readFile` uses a 16 MiB limit and delegates to the selected codec.
- `loadAuto` returns `null` for unknown extensions.
- Parse errors from the selected codec are available through `lastError()`.
- `readFile` I/O failures use `DataErrorKind.Io`.
- `writeFile` returns `false` on I/O failure and does not set a codec error.
