# `net::Native`

## Purpose

Runtime-internal POSIX socket wrappers used by `copl.net.socket`.

This class is not part of the public networking API. Language programs should use
`TcpSocket`, `TcpListener`, and `NetError` instead.

## Import

The module is loaded through `copl.net.socket`:

```copl
import copl.net.socket;
```

## Runtime notes

- Declared as a private extern class in `modules/copl/net/native.copl`.
- Wraps `getaddrinfo`, `socket`, `connect`, `bind`, `listen`, `accept`, `send`,
  `recv`, `poll`, `shutdown`, and `close`.
- Descriptor values are plain `int` values.
- The last socket error is thread-local.
- Address resolution failures use `gai_strerror`; socket failures use `strerror`.
- `connect` accepts a timeout in milliseconds. A negative timeout uses blocking
  connect.
- `accept` accepts a timeout in milliseconds. A negative timeout blocks.
- `send` uses `MSG_NOSIGNAL` on Linux so a closed peer does not raise `SIGPIPE`.
- Host and address strings are passed as `char[]`.
