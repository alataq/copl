# `std::Assets`

## Purpose

Access static files embedded into the binary at build time.

## Import

```copl
import copl.assets;
```

Assets are declared in `manifest.json`:

```json
{
  "assets": {
    "logo": "assets/logo.png",
    "web/index.html": "assets/web/index.html"
  }
}
```

Asset names are case-sensitive UTF-8 strings. Paths are resolved from the project
root. Names and bytes are embedded; the original files are not needed at runtime.

## Types

### `Asset`

```copl
public std::String name;
public int size;

byte[] bytes()
std::String text()
bool isEmpty()
```

- `size` is the byte length.
- `bytes()` returns a fresh copy of the embedded bytes.
- `text()` maps one byte to one character. It preserves UTF-8 bytes but does not
  decode Unicode code points.
- `isEmpty()` is true when `size == 0`.

### `Assets`

```copl
static int count()
static std::Vector<std::String> names()
static Asset? get(std::String name)
static Asset? get(char[] name)
static Asset? at(int index)
static bool contains(std::String name)
static bool contains(char[] name)
```

- `get` returns `null` when the name is absent.
- `at` returns `null` for an invalid index.
- `names` returns names in sorted order.
- `count` is zero when the manifest declares no assets.

## Example

```copl
import copl.assets;
import copl.string;

Asset? maybeLogo = Assets.get(new String("logo"));
if(maybeLogo != null) {
    Asset logo = maybeLogo;
    byte[] bytes = logo.bytes();
    int length = logo.size;
}
```

## Notes

- Asset bytes live in generated C static storage.
- `bytes()` copies because the COPL array type is mutable and GC-managed.
- Lookup names must contain no NUL.
- No compression, encryption, or runtime filesystem fallback is performed.
- Assets are included by `build` and `emit-c`. `check` validates declarations and
  file existence but does not read asset contents.
