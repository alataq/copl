# `net::http`

## Purpose

Blocking HTTP/1.1 client built on `copl.net.socket`. The client is
byte-oriented, honors HTTP response framing, follows redirects, and reports
protocol and transport failures through `HttpError`.

## Status

The replacement client is implemented for the core HTTP/1.1 use cases:

- `Content-Length`, chunked, and close-delimited response bodies
- no-body responses (`HEAD`, `1xx`, `204`, `304`)
- case-insensitive header lookup with duplicate preservation
- connect, read, and write timeouts
- configurable header and body limits
- redirects with relative `Location` resolution
- byte bodies with a text helper for callers that need strings

TLS, keep-alive, streaming bodies, compression, and HTTP/2 are not implemented.
See `doc/project/http-client-plan.md` for the remaining phases.

## Import

```copl
import copl.net.http;
```

## Types

### `HttpErrorKind`

```copl
public enum HttpErrorKind {
    None,
    InvalidUrl,
    UnsupportedScheme,
    Connect,
    Timeout,
    Write,
    Read,
    MalformedStatus,
    MalformedHeader,
    InvalidContentLength,
    ConflictingFraming,
    ChunkedEncoding,
    BodyTooLarge,
    HeadersTooLarge,
    TooManyRedirects,
    UnsupportedTransferEncoding
}
```

`InvalidUrl` is reported when `net::Url.isValid()` is false. Unsupported or
non-HTTP schemes are reported as `UnsupportedScheme`.

### `HttpError`

```copl
new HttpError(HttpErrorKind kind, int code, std::String message)

HttpErrorKind kind
int code
std::String message
```

Returned by `Client.lastError()` when a request fails.

### `Header`

```copl
new Header(std::String name, std::String value)

std::String name
std::String value
nameEquals(std::String other): bool
```

Header-name comparison is case-insensitive.

### `Headers`

```copl
new Headers()

add(std::String name, std::String value)
add(char[] name, char[] value)
get(std::String name): std::String?
getAll(std::String name): std::Vector<std::String>
contains(std::String name): bool
getLength(): int
getEntry(int index): Header
nameAt(int index): std::String
valueAt(int index): std::String

static nameEquals(std::String left, std::String right): bool
```

Names are compared case-insensitively. Order and duplicate names are
preserved. `get` returns the first matching value.

### `Request`

```copl
new Request(std::String method, net::Url url)

std::String method
net::Url url
Headers headers
byte[] body
int bodyLength

int connectTimeoutMilliseconds
int readTimeoutMilliseconds
int writeTimeoutMilliseconds
int maxHeaderBytes
int maxBodyBytes
int maxRedirects
bool followRedirects

setBody(byte[] body, int length)
setBodyText(char[] text)
hasBody(): bool
```

Defaults:

```text
connect timeout: 10000 ms
read timeout:    30000 ms
write timeout:   30000 ms
max headers:     65536 bytes
max body:        16777216 bytes
max redirects:   10
follow redirects: true
```

`setBody` stores the caller-provided array; `setBodyText` copies characters into
a new byte array.

### `Response`

```copl
new Response()

std::String protocol
int status
std::String reason
Headers headers
byte[] body
int bodyLength
net::Url? finalUrl
int redirectCount

header(std::String name): std::String?
header(char[] name): std::String?
bodyText(): std::String
```

`finalUrl` is the URL that produced the final response, including redirects.
`redirectCount` is the number of redirects followed.

`bodyText` converts each byte to one character. It is a convenience helper, not
a UTF-8 decoder.

### `Client`

```copl
new Client()

get(std::String url): Response?
getUrl(net::Url url): Response?
post(std::String url, byte[] body, int bodyLength): Response?
send(Request request): Response?
lastError(): HttpError?
```

Nullable returns indicate failure. Non-2xx statuses are successful `Response`
values, not errors.

`get` and `post` create a default `Request`. Use `send` to configure timeouts,
limits, headers, redirect behavior, or the request body.

## Request behavior

`Client.send`:

- rejects non-HTTP URLs with `UnsupportedScheme`
- opens a TCP connection to the target host and port
- applies the request read and write timeouts to the socket
- sends an HTTP/1.1 request with `Host`, `Connection: close`, and
  `User-Agent: COPL` unless those headers are supplied
- adds `Content-Length` when required and not supplied
- appends caller-supplied headers in order
- parses the response with the configured limits
- closes the socket after the response is read

`301`, `302`, `303`, `307`, and `308` are followed by default. For `301`, `302`,
and `303`, the method becomes `GET` and the body is dropped unless the method is
already `HEAD`. `307` and `308` preserve the method and body. Sensitive headers
(`Authorization`, `Proxy-Authorization`, `Cookie`) are removed when the host or
port changes.

## Response framing

Framing is applied in this order:

1. `HEAD`, `1xx`, `204`, and `304` responses have no body.
2. `Transfer-Encoding` with `chunked` uses the chunked decoder, including chunk
   extensions and trailers.
3. `Transfer-Encoding` together with `Content-Length` is rejected as
   `ConflictingFraming`.
4. Any other `Transfer-Encoding` is rejected as
   `UnsupportedTransferEncoding`.
5. A single valid `Content-Length` bounds the body.
6. Without either header, the body is read until EOF.

Header and body limits are enforced on every path. Read timeouts are reported as
`Timeout` when the socket timeout can be identified; other read failures are
reported as `Read`.

## Example

```copl
import copl.net.http;
import copl.string;

namespace app {
    public class Main {
        public Main() { }

        public int main(int[] args) {
            Client client = new Client();
            Response? fetched = client.get(new String("http://127.0.0.1:8080/"));
            if(fetched != null) {
                Response response = fetched;
                if(response.status == 200) {
                    return response.bodyText().getLength();
                }
                return response.status;
            }

            HttpError? maybeError = client.lastError();
            if(maybeError != null) {
                HttpError error = maybeError;
                return int(error.kind);
            }
            return 0;
        }
    }
}
```

## Internal types

`Reader` and `Parser` are public for module composition but are not the intended
end-user API. `Reader` buffers bytes from a `net::TcpSocket`; `Parser` turns a
reader into a `Response` using the framing rules above.

## Limitations

- No TLS or HTTPS. HTTPS URLs fail with `UnsupportedScheme`.
- No keep-alive or connection reuse.
- No streaming request or response bodies. Bodies are buffered in memory.
- No compression, cookies, authentication helpers, proxies, or multipart
  encoding.
- `bodyText` is a byte-to-character helper and does not validate or decode
  UTF-8.
- URL resolution handles absolute URLs, network-path references, absolute paths,
  relative paths with dot-segment removal, and query-only/fragment-only
  references. Percent-decoding is not performed.
- The module targets POSIX sockets; Windows is not supported yet.
