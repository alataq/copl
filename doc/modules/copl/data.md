# `data` namespace

## Purpose

The `data` modules provide a format-independent value model and codecs for
reading and writing structured text formats.

The core module defines `DataValue`, shared limits and diagnostics, codec
interfaces, and small text scanning/building helpers. Format modules live under
`copl.data.*`.

## Import

```copl
import copl.data;
```

## Types

```copl
enum DataKind { Null, Bool, Int, Float, String, Array, Object, DateTime }

enum DataErrorKind {
    None, UnexpectedEnd, UnexpectedToken, InvalidEscape, InvalidNumber,
    InvalidUtf8, DuplicateKey, TrailingComma, UnsupportedExpression,
    DepthLimit, SizeLimit, InvalidSyntax, Io
}

class DataError {
    public DataErrorKind kind;
    public std::String message;
    public int offset;
    public int line;
    public int column;
}

class DataLimits {
    public DataLimits();
    public DataLimits(int maxBytes, int maxDepth, int maxStringLength, int maxItems);
}

class DataMember {
    public std::String name;
    public DataValue value;
}

class DataValue { ... }
```

Default limits:

- `maxBytes`: 16 MiB
- `maxDepth`: 256
- `maxStringLength`: 1 MiB
- `maxItems`: 1,000,000

## `DataValue`

Constructors and predicates:

```copl
DataValue.nullValue()
DataValue.ofBool(bool value)
DataValue.ofInt(int value)
DataValue.ofFloat(float value)
DataValue.ofString(std::String value)
DataValue.ofChars(char[] value)
DataValue.ofArray()
DataValue.ofObject()
DataValue.ofDateTime(std::String value)

bool isNull()
bool isBool()
bool isInt()
bool isFloat()
bool isNumber()
bool isString()
bool isArray()
bool isObject()
bool isDateTime()
```

Accessors and mutation:

```copl
bool asBool(bool fallback)
int asInt(int fallback)
float asFloat(float fallback)
std::String asString(std::String fallback)
int length()
DataValue? at(int index)
bool has(std::String key)
DataValue? get(std::String key)
DataValue? getChars(char[] key)
bool set(std::String key, DataValue value)
bool push(DataValue value)
bool remove(std::String key)
```

- `as*` methods return the fallback when the kind does not match.
- `at` returns `null` for a non-array or an out-of-range index.
- `get` returns `null` when the key is missing.
- `set` replaces an existing member or appends a new one.
- `push` appends to an array value.
- `remove` removes an object member by name.

## Codec interface

```copl
interface DataCodec {
    std::String formatName();
    DataValue? parseText(std::String text);
    std::String writeText(DataValue value);
    std::String writePretty(DataValue value);
    DataError? lastError();
}
```

Format classes extend `BaseCodec`, which implements `DataCodec` and provides
`lastError()` plus protected `fail(...)`/`clearError()` helpers.

There are no exceptions. A failed parse returns `null`; inspect `lastError()`.
On success `lastError()` is `null`.

## Text helpers

`TextScanner` tracks index, line, and column over a `char[]` and exposes
whitespace/comment skipping. `TextBuilder` accumulates output without repeated
`String.concat` allocations.

## Formats

- `copl.data.json` — `Json`, `Jsonc`, `Json5`
- `copl.data.ndjson` — `Ndjson`
- `copl.data.yaml` — `Yaml`
- `copl.data.toml` — `Toml`
- `copl.data.xml` — `Xml`
- `copl.data.hcl` — `Hcl`
- `copl.data.csv` — `Csv`
- `copl.data.tsv` — `Tsv`
- `copl.data.ini` — `Ini`
- `copl.data.dotenv` — `Env`
- `copl.data.properties` — `Properties`
- `copl.data.file` — `DataFile`

## Notes

- DateTime values are stored as their textual representation, not normalized.
- Object member order follows parse or insertion order.
- Duplicate key policy is format-specific.
- Most format classes provide `fromText` and `toText` static helpers.
  `Json` also provides `fromChars` and `toPrettyText`.
- `DataFormat` includes `Unknown` for unrecognized file extensions.
