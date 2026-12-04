# `data::Json`

## Purpose

JSON, JSONC, and JSON5 parsing and writing.

## Import

```copl
import copl.data.json;
```

## Types

```copl
class JsonOptions {
    public bool allowComments;
    public bool allowTrailingCommas;
    public bool allowUnquotedKeys;
    public bool allowSingleQuotes;
    public bool allowSpecialNumbers;
    public bool allowHexNumbers;
}

class Json extends BaseCodec
class Jsonc extends Json
class Json5 extends Json
```

All options default to `false`.

## Constructors

```copl
new Json()
new Json(JsonOptions options)
new Jsonc()
new Json5()
```

- `Jsonc` enables comments and trailing commas.
- `Json5` enables comments, trailing commas, unquoted keys, single quotes,
  special numbers, and hexadecimal numbers.

## API

```copl
DataValue? parseText(std::String text)
DataValue? parseChars(char[] text)
DataValue? parseChars(char[] text, DataLimits limits)
std::String writeText(DataValue value)
std::String writePretty(DataValue value)

static DataValue? fromText(std::String text)
static DataValue? fromChars(char[] text)
static std::String toText(DataValue value)
static std::String toPrettyText(DataValue value)
```

## Mapping

- JSON object -> `DataValue` object
- JSON array -> `DataValue` array
- string -> `String`
- `true` / `false` -> `Bool`
- `null` -> `Null`
- integer token -> `Int`
- number with fraction/exponent, `Infinity`, or `NaN` -> `Float`

## Notes

- Duplicate object keys are rejected with `DataErrorKind.DuplicateKey`.
- Strings support `\"`, `\\`, `\/`, `\b`, `\f`, `\n`, `\r`, `\t`,
  `\uXXXX`, and surrogate pairs.
- `writePretty` uses two-space indentation.
- JSON comments are never written.
