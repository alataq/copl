# `data::Ini`

## Purpose

INI parsing and writing with configurable separators, comments, sections, and
escaping.

## Import

```copl
import copl.data.ini;
```

## Types

```copl
class IniOptions {
    public bool allowSections;
    public bool allowHashComments;
    public bool allowSemicolonComments;
    public bool allowColonSeparator;
    public bool allowEqualsSeparator;
    public bool allowExportPrefix;
    public bool allowLineContinuation;
    public bool allowEscapes;
    public bool allowQuotes;
    public bool trimWhitespace;
    public bool overwriteDuplicates;
}

class Ini extends BaseCodec
```

Defaults: sections, `#`/`;` comments, `:`/`=` separators, quotes, trimming, and
duplicate overwrite are enabled. Export prefixes, line continuation, and escapes
are disabled.

## API

```copl
new Ini()
new Ini(IniOptions options)

DataValue? parseText(std::String text)
DataValue? parseChars(char[] text)
DataValue? parseChars(char[] text, DataLimits limits)
std::String writeText(DataValue value)
std::String writePretty(DataValue value)

static DataValue? fromText(std::String text)
static std::String toText(DataValue value)
```

## Mapping

- Top-level keys become root object members.
- `[section]` creates a nested object under `section`.
- All values are parsed as strings.
- Duplicate keys overwrite by default; disable `overwriteDuplicates` to keep the
  first value.

## Notes

- Comments are stripped outside quotes.
- Quoted values are unquoted when `allowQuotes` is enabled.
- Escapes are decoded when `allowEscapes` is enabled.
- The writer emits scalar root members first, then section objects.
