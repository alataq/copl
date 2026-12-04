# `data::Toml`

## Purpose

TOML parsing and writing for common configuration data.

The codec supports a practical subset of TOML 1.0.

## Import

```copl
import copl.data.toml;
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

- tables `[table]` and arrays of tables `[[table]]`
- dotted keys
- basic, literal, multiline basic, and multiline literal strings
- integers in decimal, hexadecimal, octal, and binary forms
- floats, `inf`, `nan`, and underscores in numbers
- booleans and arrays
- inline tables
- offset/local date-times, local dates, and local times
- comments

## Mapping

- tables and inline tables -> `DataValue` object
- arrays -> `DataValue` array
- dates and times -> `DateTime`, preserving the source text
- duplicate keys are rejected

## Notes

- Tables are represented as nested objects.
- Arrays of tables are represented as arrays of objects and written back with
  `[[table]]` headings.
- `writePretty` is identical to `writeText`.
