# `data::Hcl`

## Purpose

HCL data/config parsing and writing. This is not a full Terraform expression
evaluator.

## Import

```copl
import copl.data.hcl;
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

- HCL attributes -> object members
- blocks -> nested objects keyed by block type and labels
- repeated blocks with the same type/labels become arrays
- lists -> arrays
- object expressions `{ ... }` -> objects
- strings, numbers, booleans, and `null` map by kind
- references and function calls are kept as strings

Example:

```hcl
resource "aws_instance" "web" {
  ami = "ami-123"
}
```

becomes:

```text
resource.aws_instance.web.ami = "ami-123"
```

## Supported syntax

- attributes and blocks
- quoted and bare block labels
- lists and object expressions
- heredocs, including `<<-`
- string escapes and template text
- `#`, `//`, and `/* ... */` comments

## Notes

- Terraform functions, variables, and interpolation are not evaluated.
- The writer emits attribute syntax; parsed blocks are written as nested object
  attributes rather than block headers.
- `writePretty` is identical to `writeText`.
