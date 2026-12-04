# `data::Env`

## Purpose

`.env` file parsing and writing. `Env` extends `Ini` with dotenv-oriented
defaults.

## Import

```copl
import copl.data.dotenv;
```

## API

```copl
new Env()

DataValue? parseText(std::String text)
DataValue? parseChars(char[] text)
DataValue? parseChars(char[] text, DataLimits limits)
std::String writeText(DataValue value)
std::String writePretty(DataValue value)
```

## Mapping

- `NAME=value` becomes an object member `NAME` with a string value.
- `export NAME=value` is accepted.
- Quoted values are unquoted.
- Escape sequences are decoded.

## Notes

- Sections, semicolon comments, and `:` separators are disabled.
- String values are written double-quoted with `\`, `"`, newline, carriage
  return, and tab escaped.
- Object members are written flat; nested objects are flattened one level.
