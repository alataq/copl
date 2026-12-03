# `net::Url`

## Purpose

URL parser and reference resolver for networking clients. It separates
authority, path, query, and fragment, validates the scheme and port, and
resolves relative references with dot-segment removal.

## Import

```copl
import copl.net.url;
```

## Construction

```copl
new Url(std::String value)
```

Fields are public:

```copl
std::String scheme
std::String userinfo
std::String host
int port
std::String path
std::String query
bool hasQuery
std::String fragment
bool hasFragment
bool valid
```

`path` does not include the query or fragment. `query` and `fragment` omit their
leading `?` and `#`. `hasQuery` and `hasFragment` distinguish an absent
component from an empty one.

`valid` is `false` when the scheme, IPv6 brackets, or port are malformed. The
object still exposes the parsed pieces and falls back to defaults where
possible.

## Supported forms

```text
scheme://host/path
scheme://host:port/path?query#fragment
scheme://user:password@host:port/path
scheme://[ipv6]/path
scheme://[ipv6]:port/path
host/path
host:port/path
```

Defaults:

- missing scheme becomes `http`
- missing host becomes `localhost`
- missing path becomes `/`
- `http` defaults to port `80`
- `https` defaults to port `443`
- an explicit port overrides the default

Schemes are lowercased and must start with a letter followed by letters, digits,
`+`, `-`, or `.`. Ports must be decimal and at most `65535`.

## API

```copl
isValid(): bool
isHttp(): bool
isHttps(): bool
defaultPort(): int
hasIpv6Host(): bool
hostHeader(): std::String
authority(): std::String
toString(): std::String
requestTarget(): std::String
resolve(std::String location): Url
```

- `hostHeader()` returns the HTTP `Host` value, including `:port` when it is not
  the scheme default. IPv6 hosts are bracketed.
- `authority()` includes `userinfo@` when present, then `hostHeader()`.
- `toString()` rebuilds a URL from the components. It always includes the path,
  preserves an empty query or fragment when the corresponding flag is set, and
  includes user information.
- `requestTarget()` returns `path` plus `?query` when present. It never includes
  the fragment.
- `resolve()` resolves absolute references, network-path references (`//host`),
  absolute paths, relative paths, query-only references (`?q`), and
  fragment-only references (`#f`).

## Resolution

Relative paths are merged with the base directory and normalized by removing
`.` and `..` segments. The base query is discarded for relative paths, while
query-only and fragment-only references inherit the base path.

Examples using `http://a/b/c/d;p?q`:

```text
g           -> http://a/b/c/g
./g         -> http://a/b/c/g
g/          -> http://a/b/c/g/
/g          -> http://a/g
//g         -> http://g/
?y          -> http://a/b/c/d;p?y
#s          -> http://a/b/c/d;p?q#s
../g        -> http://a/b/g
../../g     -> http://a/g
g/../h      -> http://a/b/c/h
g?y#s       -> http://a/b/c/g?y#s
```

`toString()` normalizes an empty path to `/`, so `http://g` resolves to
`http://g/`.

## Limitations

- Percent-decoding and percent-encoding are not performed.
- User information is separated but not decoded.
- Fragments are separated but not sent in HTTP request targets.
- IDNA/Unicode host normalization is not performed.
- Resolution removes dot segments and repeated slashes in the resolved path.
- Scheme-specific rules beyond the generic syntax are not implemented.
