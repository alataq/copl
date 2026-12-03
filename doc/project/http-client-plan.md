# HTTP client replacement plan

## Status

The original v0 client has been replaced by the module layout and core behavior
described here. Implemented:

- explicit `HttpError` and `HttpErrorKind`
- case-insensitive `Headers` with duplicate preservation
- buffered byte `Reader`
- `Content-Length`, chunked, and close-delimited framing
- no-body handling for `HEAD`, `1xx`, `204`, and `304`
- header and body limits
- connect, read, and write timeouts
- `Request` and `Response` objects with byte bodies
- redirects, relative `Location` resolution, and `finalUrl`/`redirectCount`
- error reporting through `Client.lastError()`

Remaining work is phase 5: TLS, keep-alive and connection reuse, streaming body
readers, and an async facade. The transport interface below is also still a
plan rather than a separate source module.

## Goals

- Correct HTTP/1.1 response framing
- byte-oriented bodies
- explicit transport/protocol error reporting
- request and response objects
- case-insensitive header lookup with duplicate preservation
- connect, read, and write timeouts
- configurable header and body limits
- redirect support with a limit
- a transport boundary that can later add TLS and connection reuse
- no compiler or runtime changes

## Non-goals for the first replacement

- HTTP/2 or HTTP/3
- HTTP server
- WebSockets
- compression
- proxies
- cookies
- authentication helpers
- multipart encoding
- async I/O
- connection pooling in the first phase

## Proposed module layout

```text
modules/copl/net/http.copl          aggregate import and compatibility API
modules/copl/net/http/error.copl    HttpError, HttpErrorKind
modules/copl/net/http/headers.copl  Headers
modules/copl/net/http/request.copl  Request
modules/copl/net/http/response.copl Response
modules/copl/net/http/reader.copl   buffered byte reader over TcpSocket
modules/copl/net/http/parser.copl   status line, headers, body framing
modules/copl/net/http/client.copl   request execution, redirects, transport
modules/copl/net/http/transport.copl planned Transport, TcpTransport
```

`modules/copl/net/http.copl` imports the submodules so existing imports of
`copl.net.http` continue to load the whole library.

## Public API sketch

```copl
namespace net::http {
    public enum HttpErrorKind {
        InvalidUrl,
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

    public class HttpError {
        public HttpErrorKind kind;
        public int code;
        public std::String message;
    }

    public class Headers {
        public add(std::String name, std::String value);
        public get(std::String name): std::String?;
        public getAll(std::String name): std::Vector<std::String>;
        public contains(std::String name): bool;
        public getLength(): int;
        public nameAt(int index): std::String;
        public valueAt(int index): std::String;
    }

    public class Request {
        public std::String method;
        public net::Url url;
        public Headers headers;
        public byte[] body;
        public int bodyLength;

        public int connectTimeoutMilliseconds;
        public int readTimeoutMilliseconds;
        public int writeTimeoutMilliseconds;
        public int maxHeaderBytes;
        public int maxBodyBytes;
        public int maxRedirects;
    }

    public class Response {
        public std::String protocol;
        public int status;
        public std::String reason;
        public Headers headers;
        public byte[] body;
        public int bodyLength;
        public net::Url finalUrl;
        public int redirectCount;
    }

    public class Client {
        public Client();
        public HttpError? lastError();
        public Response? send(Request request);
        public Response? get(net::Url url);
        public Response? post(net::Url url, byte[] body, int bodyLength);
    }
}
```

Nullable returns still indicate failure. `Client.lastError()` provides the
reason. Non-2xx statuses are successful `Response` values, not errors.

## Header model

`Headers` should:

- compare names case-insensitively
- preserve original names and order
- allow duplicate names
- trim optional whitespace around values
- reject control characters
- reject obsolete line folding
- enforce a total header size limit

## Response framing rules

Apply these rules in order:

1. `HEAD`, `1xx`, `204`, and `304` responses have no body.
2. If `Transfer-Encoding` contains `chunked`, use the chunked decoder.
3. If both `Transfer-Encoding` and `Content-Length` are present, reject the
   response as conflicting framing.
4. If `Content-Length` is present, require one valid non-negative value and read
   exactly that many bytes.
5. Otherwise, read until EOF.
6. Enforce `maxBodyBytes` during every read path.

Chunked decoding must support chunk extensions and trailers, enforce chunk-size
limits, and reject malformed terminators.

## Internal reader

Add an internal `HttpReader` around `TcpSocket`:

```text
fill(): bool
readLine(maxBytes): std::String?
readExact(byte[] destination, int length): int
readUntilEof(maxBytes): byte[]?
```

The reader owns a byte buffer and must not use `String` for body storage.

## Timeouts and limits

Defaults should be explicit and conservative, for example:

```text
connect timeout: 10s
read timeout:    30s
write timeout:   30s
max headers:     64 KiB
max body:        16 MiB
max redirects:   10
```

The API may expose setters later, but the first implementation should enforce
fixed defaults.

## Redirects

Support `301`, `302`, `303`, `307`, and `308`.

Rules:

- resolve relative `Location` values against the current URL
- add `Url.resolve(relative)` to `copl.net.url`
- enforce `maxRedirects`
- rewrite to `GET` and drop the body for `301`, `302`, and `303` unless the
  method is already `HEAD`
- preserve method and body for `307` and `308`
- strip sensitive headers when the origin changes
- set `finalUrl` and `redirectCount` on the final response

## Transport boundary

Add an internal transport interface:

```copl
public interface Transport {
    public net::TcpSocket? connect(net::Url url, int timeoutMilliseconds);
}
```

The first implementation is `TcpTransport`. A future `TlsTransport` can implement
the same interface without changing the parser or client.

## TLS plan

TLS is a separate phase. It requires a dependency decision:

- link against OpenSSL
- use a platform TLS API
- implement a minimal TLS stack only if the scope is deliberately limited

The HTTP API should reject `https` until a transport is installed, with
`HttpErrorKind.UnsupportedScheme`.

## Implementation phases

### Phase 0: foundation (implemented)

- add `HttpError`, `HttpErrorKind`, `Headers`
- add `Reader` (the planned `HttpReader`)
- add status-line and header parsing tests

### Phase 1: correct buffered client (implemented)

- parse `Content-Length`
- handle no-body statuses and `HEAD`
- return byte bodies
- enforce read, write, and connect timeouts
- enforce header and body limits
- replace the current `Client` implementation

### Phase 2: transfer encodings (implemented)

- chunked decoder
- chunk extensions and trailers
- conflict and malformed framing errors
- close-delimited fallback

### Phase 3: request and redirects (implemented)

- request object and header merging
- redirect handling
- relative URL resolution
- final URL reporting

### Phase 4: ergonomic wrappers (implemented)

- `get`, `post`, and byte/body convenience methods
- optional text decoding helpers outside the core response type
- backward-compatible wrappers where practical

### Phase 5: advanced transport (planned)

- TLS
- keep-alive and connection reuse
- optional streaming body reader
- optional async facade over tasks

## Test plan

Loopback tests should use a scripted server that writes exact response bytes.

Required cases:

- `Content-Length` body
- chunked body
- close-delimited body
- `HEAD`, `204`, `304`
- `1xx` followed by a final response
- duplicate `Set-Cookie` headers
- case-insensitive header lookup
- binary body preservation
- malformed status line
- invalid `Content-Length`
- both `Transfer-Encoding` and `Content-Length`
- oversized header section
- oversized body
- read timeout
- redirect chain and redirect limit
- relative `Location`
- 307/308 method and body preservation
- TLS rejection before TLS support

Tests should not rely on external network access.

## Migration

Keep the existing `Client.get`, `Client.post`, and `Client.request` names where
possible. Change body types from `String` to `byte[]` only in the replacement API;
provide text helpers for callers that need strings.

Do not build new features on the current v0 parser.
