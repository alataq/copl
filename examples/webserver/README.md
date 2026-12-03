# WebServer

A small static-file HTTP server written in COPL.

It serves files from `www/`, handles `GET` and `HEAD`, spawns one task per
connection, and serves embedded HTML error pages from `errors/`.

## Build and run

From the repository root:

```bash
bun run src/cli.ts build examples/webserver --copl-path modules
cd examples/webserver
./build/webserver
```

Then open <http://127.0.0.1:8080/>.

## Configuration

```text
WEB_PORT   listening port, default 8080
WEB_ROOT   static file root, default www
```

Example:

```bash
WEB_PORT=9000 WEB_ROOT=www ./build/webserver
```

## Features covered

- `net::TcpListener` and `net::TcpSocket`
- `TcpSocket.detach()` for ownership transfer to a task
- fire-and-forget per-connection tasks with `&handleConnection(...)`
- `io::Fs`, `io::File`, and `io::Path` for static file serving
- `io::Assets` for embedded 400/403/404/405/500 pages
- request parsing for `GET` and `HEAD`
- MIME type selection
- directory index lookup
- path traversal and symlink checks
- `Connection: close` HTTP/1.1 responses

## Try it

```bash
curl -i http://127.0.0.1:8080/
curl -i http://127.0.0.1:8080/hello.txt
curl -i http://127.0.0.1:8080/missing
curl -I http://127.0.0.1:8080/style.css
```

The `404` response body comes from `errors/404.html`, which is embedded into the
binary through `manifest.json` assets.
