# `data::Ndjson`

## Purpose

Newline-delimited JSON. Each non-empty line is one JSON value.

## Import

```copl
import copl.data.ndjson;
```

## API

```copl
DataValue? parseText(std::String text)
DataValue? parseChars(char[] text)
DataValue? parseLines(char[] text, DataLimits limits)
std::String writeText(DataValue value)
std::String writePretty(DataValue value)

static DataValue? fromText(std::String text)
static std::String toText(DataValue value)
```

## Mapping

- Parsing returns an array containing one value per non-empty line.
- Blank lines and `\r` line endings are ignored.
- Writing an array emits each element on its own line.
- Writing a non-array value emits one line.

## Notes

- Each line is parsed as JSON using `Json`.
- Errors report the offending line and column.
- `writePretty` is identical to `writeText`.
