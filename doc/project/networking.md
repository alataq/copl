# Networking modules

## Status

Implemented without compiler-core changes:

- POSIX TCP client and listener sockets
- POSIX UDP sockets, including sender-address capture
- URL parsing and reference resolution
- blocking HTTP/1.1 client with byte bodies, framing limits, timeouts, and
  redirects

Planned but not implemented:

- TLS
- HTTP keep-alive and connection reuse
- streaming request and response bodies
- HTTP server
- TLS
- asynchronous networking
- TCP peer and local address reporting
- DNS caching

## Module layout

```text
modules/copl/net/native.copl   internal POSIX socket wrappers
modules/copl/net/socket.copl   TcpSocket, TcpListener, UdpSocket, NetError
modules/copl/net/url.copl      Url parser
modules/copl/net/http.copl     aggregate import for the HTTP client
modules/copl/net/http/*.copl   errors, headers, request, response, reader,
                               parser, and client
```

Documentation:

- `doc/modules/copl/net/native.md`
- `doc/modules/copl/net/socket.md`
- `doc/modules/copl/net/url.md`
- `doc/modules/copl/net/http.md`

## Design

Networking lives entirely in COPL modules under `modules/copl/net`.

- C helpers are declared with `cinclude` and `cinline`.
- The helper class is a private extern class.
- Public classes wrap descriptors and expose COPL values.
- No compiler or runtime changes are required.
- Hosts use `std::String`; buffers use `char[]` or `byte[]`.
- UDP receive helpers capture the last sender in thread-local C storage, which
  the datagram wrappers read immediately after `recvfrom`.

The first implementation is blocking. Concurrency comes from tasks, separate
processes, or short socket timeouts.

## Testing

`tests/net.test.ts` builds temporary projects against `modules/` and runs:

- a TCP loopback client/server
- a UDP loopback exchange with sender-address capture
- URL parsing and resolution checks
- HTTP GET, chunked decoding, redirects, and read-timeout checks against
  loopback servers

The tests require a C compiler and POSIX sockets.

## Compatibility

The implementation currently targets Linux/POSIX:

- `getaddrinfo`
- BSD sockets
- `poll`
- `MSG_NOSIGNAL`
- `SO_RCVTIMEO` and `SO_SNDTIMEO`

Windows is not supported by these modules yet.
