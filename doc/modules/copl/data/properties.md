# `data::Properties`

## Purpose

Java `.properties` parsing and writing. `Properties` extends `Ini`.

## Import

```copl
import copl.data.properties;
```

## API

```copl
new Properties()

DataValue? parseText(std::String text)
DataValue? parseChars(char[] text)
DataValue? parseChars(char[] text, DataLimits limits)
std::String writeText(DataValue value)
std::String writePretty(DataValue value)
```

## Mapping

- `key=value` and `key:value` become object members with string values.
- Backslash line continuations are supported.
- Escape sequences are decoded.

## Notes

- Sections, `;` comments, and export prefixes are disabled.
- Keys escape spaces, `\`, `=`, `:`, `#`, and `!`.
- Values escape `\`, newline, carriage return, and tab.
- Object members are written flat.
