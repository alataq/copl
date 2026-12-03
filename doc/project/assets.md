# Embedded assets

## Status

Implemented.

- `manifest.json` supports an optional `assets` object.
- Asset bytes are embedded into generated C.
- `copl.assets` exposes `Asset` and `Assets`.
- `build`, `run`, and `emit-c` include assets automatically.
- `check` validates asset declarations and file existence.

## Manifest

```json
"assets": {
  "logo": "assets/logo.png",
  "web/index.html": "assets/web/index.html",
  "empty": "assets/empty.bin"
}
```

Names are non-empty, case-sensitive UTF-8 strings without NUL. Paths are
non-empty and resolve from the project root. Targets must be regular files.

## Generated representation

The generated C translation unit contains:

- one `unsigned char` array per asset
- one UTF-8 name array per asset with a trailing NUL
- a sorted descriptor table
- lookup functions used by `copl.assets`

Assets are sorted by name for deterministic output. Empty assets use a
one-byte placeholder array with logical size zero.

## Runtime API

```copl
import copl.assets;

Assets.count()
Assets.names()
Assets.get(name)
Assets.at(index)
Assets.contains(name)
```

`Asset` exposes `name`, `size`, `bytes()`, `text()`, and `isEmpty()`.

`bytes()` returns a copy because static C memory cannot be exposed as a mutable
GC-managed COPL array.

## Limitations

- no compression or encryption
- no runtime filesystem fallback
- no glob expansion or content deduplication
- no automatic rebuild on asset changes outside the manifest dependency model
- large assets increase generated C size and compile time
