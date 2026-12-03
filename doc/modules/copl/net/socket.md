# `net::socket`

## Purpose

Blocking TCP client/listener sockets and UDP sockets over the POSIX socket API.

## Import

```copl
import copl.net.socket;
```

## Error handling

Named methods return `null` or `-1` on failure. Use `NetError` for the last
socket error:

```copl
NetError.lastError(): int
NetError.lastMessage(): std::String
```

The error value is thread-local.

## `TcpSocket`

### Lifecycle

```copl
new TcpSocket(int fd)
TcpSocket.connect(std::String host, int port): TcpSocket?
TcpSocket.connect(std::String host, int port, int timeoutMilliseconds): TcpSocket?
close()
```

- `connect` resolves IPv4 and IPv6 addresses.
- A negative timeout uses blocking connect.
- A timeout of zero polls once.
- A host may be a name or numeric address.
- `close()` is idempotent and is also called by `__finalize`.
- Ownership of a connected socket belongs to the `TcpSocket` value.

### State and timeouts

```copl
isValid(): bool
getFd(): int
detach(): int
setReadTimeout(int milliseconds)
setWriteTimeout(int milliseconds)
setTimeout(int readMilliseconds, int writeMilliseconds)
setBlocking(bool blocking)
waitReadable(int milliseconds): int
```

`detach()` returns the file descriptor and marks the `TcpSocket` closed without
closing the descriptor. Use it to transfer ownership to a task or another
wrapper.

`waitReadable` returns:

- `1` when data or EOF can be read
- `0` on timeout
- `-1` on error

Negative timeout values disable the corresponding socket timeout.

### Transfer

```copl
send(char[] data): int
send(char[] data, int length): int
sendBytes(byte[] data): int
sendBytes(byte[] data, int length): int
receive(char[] buffer): int
receiveBytes(byte[] buffer): int
```

- `send` writes the whole requested range unless an error occurs.
- `receive` performs one `recv` call.
- A receive result of `0` means EOF.
- A result of `-1` means error; inspect `NetError`.
- `char[]` is used for text and `byte[]` for binary payloads.

### Shutdown

```copl
shutdownRead()
shutdownWrite()
```

## `TcpListener`

### Lifecycle

```copl
new TcpListener(int fd)
TcpListener.bind(std::String host, int port): TcpListener?
TcpListener.bind(std::String host, int port, int backlog): TcpListener?
TcpListener.bindAny(int port): TcpListener?
TcpListener.bindAny(int port, int backlog): TcpListener?
close()
```

- `host` may be empty to bind all interfaces.
- Port `0` requests an ephemeral port; use `getPort()` to read it.
- `bind` enables `SO_REUSEADDR`.
- `close()` is idempotent and is also called by `__finalize`.

### Accepting

```copl
getFd(): int
getPort(): int
accept(): TcpSocket?
accept(int timeoutMilliseconds): TcpSocket?
setBlocking(bool blocking)
```

A negative accept timeout blocks. A timeout returns `null`.

## `UdpSocket`

### Lifecycle

```copl
new UdpSocket(int fd)
UdpSocket.bind(std::String host, int port): UdpSocket?
UdpSocket.bindAny(int port): UdpSocket?
UdpSocket.connect(std::String host, int port): UdpSocket?
close()
```

- `bind` attaches the socket to a local address. Port `0` requests an ephemeral
  port; use `getPort()` to read it.
- `connect` sets a default destination for `send` and `receive`, but does not
  perform a handshake.
- `close()` is idempotent and is also called by `__finalize`.

### State and timeouts

```copl
isValid(): bool
getFd(): int
getPort(): int
setReadTimeout(int milliseconds)
setWriteTimeout(int milliseconds)
setTimeout(int readMilliseconds, int writeMilliseconds)
setBlocking(bool blocking)
waitReadable(int milliseconds): int
```

The timeout and wait behavior matches `TcpSocket`.

### Sending

```copl
send(char[] data): int
send(char[] data, int length): int
sendBytes(byte[] data): int
sendBytes(byte[] data, int length): int

sendTo(std::String host, int port, char[] data): int
sendTo(std::String host, int port, char[] data, int length): int
sendBytesTo(std::String host, int port, byte[] data): int
sendBytesTo(std::String host, int port, byte[] data, int length): int
```

- `send` and `sendBytes` require a connected socket.
- `sendTo` and `sendBytesTo` resolve the destination for each datagram.
- A return value of `-1` indicates an error.

### Receiving

```copl
receive(char[] buffer): int
receiveBytes(byte[] buffer): int

receiveDatagram(char[] buffer): UdpDatagram?
receiveBinaryDatagram(byte[] buffer): UdpBinaryDatagram?
```

- `receive` and `receiveBytes` return the number of bytes received, or `-1` on
  error.
- `receiveDatagram` and `receiveBinaryDatagram` also capture the sender address.
- Datagram `data` aliases the supplied buffer; reuse of the buffer updates the
  object's contents.
- Datagrams larger than the supplied buffer are truncated by the operating
  system.

`UdpDatagram`:

```copl
std::String host
int port
char[] data
int length
```

`UdpBinaryDatagram` has the same fields except `data` is `byte[]`.

### UDP example

```copl
import copl.net.socket;
import copl.string;

namespace app {
    public class Main {
        public Main() { }

        public int main(int[] args) {
            UdpSocket? created = UdpSocket.bind(new String("127.0.0.1"), 0);
            if(created != null) {
                UdpSocket server = created;
                char[64] buffer = [...0];
                UdpDatagram? received = server.receiveDatagram(buffer);
                if(received != null) {
                    UdpDatagram datagram = received;
                    server.sendTo(datagram.host, datagram.port, new String("ok").toArray());
                }
                server.close();
            }
            return 0;
        }
    }
}
```

## Example

```copl
import copl.net.socket;
import copl.string;

namespace app {
    public class Main {
        public Main() { }

        public int main(int[] args) {
            TcpListener? created = TcpListener.bind(new String("127.0.0.1"), 0, 8);
            if(created != null) {
                TcpListener listener = created;
                TcpSocket? accepted = listener.accept(1000);
                if(accepted != null) {
                    TcpSocket socket = accepted;
                    char[] message = "hello";
                    socket.send(message);
                    socket.close();
                }
                listener.close();
            }
            return 0;
        }
    }
}
```

## Notes

- TCP and UDP sockets block by default. Use tasks or short timeouts for
  concurrency.
- A socket value is not safe for simultaneous use from multiple threads.
- There is no TLS support in this module.
- TCP peer address and local address reporting are not exposed yet.
- UDP sender reporting is exposed through the datagram classes.
