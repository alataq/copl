# Module documentation

Module docs live under `doc/modules/`.

## Convention

Use the module namespace path as the documentation path:

```text
modules/copl/vector.copl        -> doc/modules/copl/vector.md
modules/copl/string.copl        -> doc/modules/copl/string.md
modules/copl/io/console.copl    -> doc/modules/copl/io/console.md
```

## Current module docs

- `copl/vector` — `copl/vector.md`
- `copl/string` — `copl/string.md`
- `copl/assets` — `copl/assets.md`
- `copl/list` — `copl/list.md`
- `copl/list/linked` — `copl/list/linked.md`
- `copl/list/map` — `copl/list/map.md`
- `copl/list/set` — `copl/list/set.md`
- `copl/io/console` — `copl/io/console.md`
- `copl/io/path` — `copl/io/path.md`
- `copl/io/file` — `copl/io/file.md`
- `copl/io/directory` — `copl/io/directory.md`
- `copl/io/metadata` — `copl/io/metadata.md`
- `copl/io/fs` — `copl/io/fs.md`
- `copl/net/native` — `copl/net/native.md`
- `copl/net/socket` — `copl/net/socket.md`
- `copl/net/url` — `copl/net/url.md`
- `copl/net/http` — `copl/net/http.md`
- `copl/data` — `copl/data.md`
- `copl/data/json` — `copl/data/json.md`
- `copl/data/ndjson` — `copl/data/ndjson.md`
- `copl/data/yaml` — `copl/data/yaml.md`
- `copl/data/toml` — `copl/data/toml.md`
- `copl/data/xml` — `copl/data/xml.md`
- `copl/data/hcl` — `copl/data/hcl.md`
- `copl/data/csv` — `copl/data/csv.md`
- `copl/data/tsv` — `copl/data/tsv.md`
- `copl/data/ini` — `copl/data/ini.md`
- `copl/data/dotenv` — `copl/data/dotenv.md`
- `copl/data/properties` — `copl/data/properties.md`
- `copl/data/file` — `copl/data/file.md`

## Suggested structure

```markdown
# Module name

## Purpose

What the module provides.

## Import

```copl
import copl.module;
```

## Types

Public classes, interfaces, and generics.

## API

Public methods and attributes, with signatures and behavior.

## Internal state

Runtime/internal fields and `__` hooks.

## Notes

Limitations, ownership, GC behavior, and thread safety.
```

## Rules

- Document public behavior, not private implementation details, unless the
  module is runtime-internal.
- Mark planned or incomplete behavior explicitly.
- Keep module docs aligned with the source file's namespace and relative path.
