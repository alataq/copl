# Embedded static assets plan

## Status

Implemented for manifest-declared assets. `manifest.json` supports `assets`,
codegen emits byte arrays and a descriptor table, and `copl.assets` exposes
`Asset` and `Assets`. The original design and optional polish phases remain
below.

## Goal

A project can declare files in `manifest.json` and access their bytes at runtime
without shipping the files separately or performing runtime filesystem I/O.

Example:

```json
{
  "defaultEntry": "app",
  "entries": { "app": "src/main.copl" },
  "assets": {
    "logo": "assets/logo.png",
    "web/index.html": "assets/web/index.html",
    "empty": "assets/empty.bin"
  }
}
```

```copl
import copl.assets;
import copl.string;

Asset? maybeLogo = Assets.get(new String("logo"));
if(maybeLogo != null) {
    Asset logo = maybeLogo;
    byte[] bytes = logo.bytes();
    int size = logo.size;
}
```

## Non-goals

- runtime filesystem loading or fallback
- automatic file watching or rebuild-on-change
- compression or encryption
- asset dependency graphs
- glob expansion
- URL/path rewriting for web builds
- deduplicating identical files
- platform resource sections, macOS bundles, or Windows `.rc` files
- hot reload

## Chosen design

Use the project manifest as the asset registry and generate a C byte table plus a
small lookup API. A standard module wraps the generated C API.

Alternatives considered:

- `casset "path"` source directives: convenient locally, but no central asset
  list, no manifest validation, and harder for tooling.
- external build scripts generating `.copl` files: extra toolchain steps and
  poor LSP/build integration.
- runtime filesystem access: does not embed assets.

The manifest approach keeps assets declarative, deterministic, and visible to
`build`, `emit-c`, and future tooling.

## Manifest schema

Add an optional `assets` object:

```json
"assets": {
  "asset-name": "path/from/project/root"
}
```

Rules:

- keys are asset names and must be non-empty
- names must not contain NUL
- names are UTF-8 and case-sensitive
- values are non-empty paths
- paths are resolved relative to the project root, like entry paths
- absolute paths are allowed for consistency with `entries`
- the target file must exist
- directories are rejected
- duplicate names are impossible in JSON objects; no array form in phase 1

New manifest types:

```ts
export interface ManifestAsset {
  readonly name: string;
  readonly path: string;
  readonly absolutePath: string;
}

export interface LoadedManifest {
  // existing fields
  readonly assets: ReadonlyMap<string, ManifestAsset>;
}
```

Every `LoadedManifest` construction must include `assets`, including the CLI
`init` path and the LSP synthetic manifest.

The manifest loader validates existence, but does not read bytes. Reading happens
during code generation so `check` and LSP diagnostics do not load large assets.

## Generated C

The compiler emits a deterministic registry into the generated translation unit.

Generated data shape:

```c
typedef struct {
    const char* name;
    size_t name_length;
    const unsigned char* data;
    size_t size;
} copl_embedded_asset;

static const unsigned char copl_embedded_asset_data_0[] = {
    0x89, 0x50, 0x4e, 0x47, ...
};

static const copl_embedded_asset copl_embedded_assets[] = {
    { "logo", 4, copl_embedded_asset_data_0, 1234 },
};
```

Implementation rules:

- Sort assets by name before emission for deterministic output.
- Emit bytes as `unsigned char` arrays, 16 bytes per line.
- Empty assets use `static const unsigned char name[] = { 0 };` with size `0`.
- Emit a placeholder table when there are no assets, plus a count of `0`.
- Emit UTF-8 name bytes explicitly; do not rely on the existing `cString`
  helper for non-ASCII names.
- Store name lengths so lookup does not depend on `strlen`.
- Emit prototypes before COPL method definitions.
- Keep all generated symbols prefixed with `copl_embedded_asset_` or
  `copl_asset_`.

Generated C API:

```c
static int64_t copl_asset_count(void);
static copl_array copl_asset_name_at(int64_t index);
static int64_t copl_asset_size_at(int64_t index);
static int64_t copl_asset_find(const char* name, int64_t length);
static copl_array copl_asset_bytes_at(int64_t index);
```

`copl_asset_bytes_at` allocates a fresh COPL byte array and copies from the
static data. Static C bytes are not exposed as writable COPL arrays.

Failure behavior for invalid indexes: return an empty `copl_array`, `-1` size,
and `-1` from `find`.

When there are no assets, these functions still exist and return `0`, empty
arrays, and `-1`.

## Standard module

Add `modules/copl/assets.copl`, namespace `std`, import path
`copl.assets`. This is a general standard module, not an `io` module.

Private extern bridge:

```copl
namespace std {
    private extern class AssetNative {
        public extern static int copl_asset_count();
        public extern static char[] copl_asset_name_at(int index);
        public extern static int copl_asset_size_at(int index);
        public extern static int copl_asset_find(char[] name, int length);
        public extern static byte[] copl_asset_bytes_at(int index);
    }
}
```

Public API:

```copl
namespace std {
    public class Asset {
        public std::String name;
        public int size;

        public byte[] bytes();
        public std::String text();
        public bool isEmpty();
    }

    public class Assets {
        public static int count();
        public static std::Vector<std::String> names();
        public static Asset? get(std::String name);
        public static Asset? get(char[] name);
        public static Asset? at(int index);
        public static bool contains(std::String name);
    }
}
```

Behavior:

- `get` returns `null` when the asset is absent.
- `at` returns `null` for an invalid index.
- `count` and `names` work even when the program embeds no assets.
- `Asset.bytes()` returns a fresh copy of the embedded bytes.
- `Asset.text()` converts one byte to one character. It preserves UTF-8 bytes but
  does not decode Unicode code points.
- `Asset.size` is the byte length.
- Names are case-sensitive.

No error object is needed. A missing asset is a normal `null` lookup.

## Codegen integration

In `src/codegen/c.ts`:

1. Add an `emitAssets()` step in `generate()` after normal globals and before
   functions are assembled.
2. Read each asset with `readFileSync`.
3. Throw a `CoplError` with the manifest path and asset name if reading fails.
4. Push data arrays and the descriptor table into `this.globals`.
5. Push generated function prototypes into `this.prototypes`.
6. Push generated function bodies into `this.functions`.
7. Do not add link flags or external dependencies.

The generated table is independent of the standard module. Importing
`copl.assets` is not required to embed the bytes; it is only required to use the
typed API.

## CLI and LSP

- `coplc build` and `coplc emit-c` include assets automatically.
- `coplc check` validates manifest asset entries and file existence.
- `coplc init` does not add an `assets` field.
- LSP synthetic manifests use `assets: new Map()`.
- Manifest diagnostics should name the asset and the manifest field, for example:
  `assets.logo points to missing file 'assets/logo.png'`.

No new CLI flags are planned for phase 1. A future `--asset name=path` override
could be added but is not necessary.

## Testing plan

Manifest tests:

- accepts a valid asset map
- rejects non-object `assets`
- rejects empty or non-string names
- rejects non-string, empty, or missing paths
- rejects directories
- rejects NUL-containing names
- resolves relative and absolute paths

Codegen/runtime tests:

- project with no assets: `Assets.count() == 0`, `get` returns `null`
- text asset: name, size, `text()`
- binary asset with bytes `0..255`
- empty asset has size `0` and empty bytes
- multiple assets are found by name
- names are case-sensitive
- missing name returns `null`
- invalid index returns `null`
- embedded source file bytes match the on-disk file
- `emit-c` output contains the asset table
- generated output is identical regardless of manifest object key order

Tooling tests:

- LSP synthetic manifest compiles
- CLI init manifest remains valid
- `--json` diagnostics remain valid for asset manifest errors

## Documentation

Add:

- `doc/modules/copl/assets.md`
- updates to `doc/project/manifest.md`
- updates to `doc/project/codegen.md`
- updates to `doc/project/cli-and-build.md` if any observable build behavior is
  documented
- `doc/modules/README.md` entry for `copl/assets`
- `doc/project/assets.md` status/usage notes once implemented

## Phases

### Phase 0: manifest registry

- add `ManifestAsset` and `LoadedManifest.assets`
- validate asset names and paths
- update CLI/LSP manifest construction
- add manifest tests

### Phase 1: C generation

- emit sorted byte arrays and descriptor table
- emit lookup/copy functions
- read asset bytes during codegen and report CoplError on failure
- add no-asset stubs
- add codegen tests

### Phase 2: COPL module

- add `copl.assets`
- implement `Asset` and `Assets`
- add runtime tests for text, binary, empty, missing, and invalid indexes

### Phase 3: tooling and docs

- update LSP synthetic manifest
- add module and manifest documentation
- add project status doc
- verify `build`, `run`, `emit-c`, `check`, and `make smoke`

### Phase 4: optional polish

- add generated-size warning for very large assets
- add `Assets.names()` sorting or preserve manifest order as a documented policy
- consider a build flag for asset compression
- consider deduplication by content hash

## Risks

- Large assets increase generated C size and compile time. Phase 1 can document a
  soft size limit or warning; do not impose a hard limit initially.
- Exposing static bytes zero-copy would require const array support that the COPL
  array ABI does not provide. Copying is the safe first choice.
- Unicode asset names require explicit UTF-8 byte emission; the existing C string
  helper is not sufficient.
- Asset table symbols must not collide across projects. The fixed
  `copl_embedded_asset_` prefix is safe because each build is one translation
  unit.

## Migration

No migration is required. `assets` is optional. Projects without assets behave
exactly as they do today.

## Decision summary

- manifest field: `assets` object
- namespace/import: `std`, `import copl.assets`
- generated format: sorted byte arrays plus descriptor table
- lookup: exact, case-sensitive UTF-8 name
- data access: copied `byte[]`, with raw-byte text helper
- no compression, encryption, runtime file access, or external tooling
