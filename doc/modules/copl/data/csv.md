# `data::Csv`

## Purpose

CSV parsing and writing with configurable delimiter, quote character, and header
handling.

## Import

```copl
import copl.data.csv;
```

## Types

```copl
class CsvOptions {
    public char delimiter;        // default ','
    public char quote;            // default '"'
    public bool hasHeader;        // default false
    public bool trimFields;       // default false
    public bool allowComments;    // default false
    public char comment;          // default '#'
}

class Csv extends BaseCodec
```

## API

```copl
new Csv()
new Csv(CsvOptions options)

DataValue? parseText(std::String text)
DataValue? parseChars(char[] text)
DataValue? parseChars(char[] text, DataLimits limits)
std::String writeText(DataValue value)
std::String writePretty(DataValue value)

static DataValue? fromText(std::String text)
static std::String toText(DataValue value)
```

## Mapping

- Without headers, parsing returns an array of row arrays.
- With `hasHeader`, the first row supplies object keys and parsing returns an
  array of objects.
- Writing an array of objects uses the first object's member names as headers
  when `hasHeader` is enabled.
- Writing an array of arrays emits rows directly.

## Notes

- Quoted fields may contain delimiters, doubled quotes, and newlines.
- `trimFields` trims unquoted and quoted field values.
- Comment lines are recognized only at the start of a row.
- `writePretty` is identical to `writeText`.
