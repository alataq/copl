# `data::Yaml`

## Purpose

YAML parsing and writing for common configuration and data documents.

The codec supports a YAML 1.2-style subset.

## Import

```copl
import copl.data.yaml;
```

## API

```copl
DataValue? parseText(std::String text)
DataValue? parseChars(char[] text)
DataValue? parseChars(char[] text, DataLimits limits)
std::String writeText(DataValue value)
std::String writePretty(DataValue value)

static DataValue? fromText(std::String text)
static std::String toText(DataValue value)
```

## Supported syntax

- block mappings and block sequences
- flow sequences `[...]` and flow mappings `{...}`
- plain, single-quoted, and double-quoted scalars
- literal `|` and folded `>` block scalars
- comments
- `null`, `true`/`false`, integers, floats, `.inf`, `.nan`, and dates
- document markers `---` and `...`

## Mapping

- YAML mapping -> `DataValue` object
- YAML sequence -> `DataValue` array
- `YYYY-MM-DD` -> `DateTime`
- other plain scalars -> `String`

## Notes

- The first document is returned; multiple documents are not combined.
- Anchors and tags are ignored. Aliases are not resolved.
- Indentation uses spaces; tab indentation is not treated specially.
- The writer emits block style and quotes strings when needed.
