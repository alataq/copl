# `data::Xml`

## Purpose

XML parsing and writing for common data/config documents.

The codec supports a practical subset of XML 1.0.

## Import

```copl
import copl.data.xml;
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

## Mapping

Parsing returns a root object whose members are root elements. Element members
use these key conventions:

- child element `item` -> key `item@element`
- repeated child elements -> array under `item@element`
- attribute `id` -> key `id@`
- text content -> key `#text`

An element with no attributes and no children becomes a string. An empty element
becomes an empty string.

## Supported syntax

- XML declaration and processing instructions
- comments and `DOCTYPE`
- CDATA sections
- the built-in named entities `amp`, `lt`, `gt`, `quot`, and `apos`
- numeric character references
- quoted attributes

## Notes

- Whitespace-only text between child elements is ignored, so indentation does
  not create `#text` members.
- Namespaces are treated as literal names; no prefix resolution is performed.
- Character references are validated as Unicode scalar values.
- `maxDepth` and `maxItems` are enforced while parsing.
- The writer emits attributes, then `#text`, then child elements.
