# `data::Tsv`

## Purpose

Tab-separated values. `Tsv` extends `Csv` and changes the delimiter to a tab and
disables field quoting.

## Import

```copl
import copl.data.tsv;
```

## API

```copl
new Tsv()

DataValue? parseText(std::String text)
DataValue? parseChars(char[] text)
DataValue? parseChars(char[] text, DataLimits limits)
std::String writeText(DataValue value)
std::String writePretty(DataValue value)
```

## Notes

- Inherits CSV header, comment, and trimming options.
- `quote` is set to `'\0'`, so tabs, newlines, and quotes are written literally.
- The writer uses `\n` line endings.
