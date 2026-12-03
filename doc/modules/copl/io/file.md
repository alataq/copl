# `io::File`

## Purpose

Blocking byte-oriented file handles with explicit open modes.

## Import

```copl
import copl.io.file;
```

## Types

### `SeekOrigin`

```copl
public enum SeekOrigin {
    Start,
    Current,
    End
}
```

### `OpenOptions`

```copl
public bool read;
public bool write;
public bool append;
public bool create;
public bool createNew;
public bool truncate;
public bool noFollow;

OpenOptions()
static readOnly(): OpenOptions
static writeOnly(): OpenOptions
static readWrite(): OpenOptions
static appendOnly(): OpenOptions
static createOnly(): OpenOptions
```

`appendOnly` sets write, append, and create. `createOnly` sets write, create, and
truncate. `createNew` and `truncate` together are rejected.

### `FileData`

```copl
public byte[] data;
public int length;

FileData(byte[] data, int length)
```

Whole-file binary reads return `FileData?` instead of a nullable array.

## Opening

```copl
File.open(std::String path, OpenOptions options): File?
File.open(char[] path, OpenOptions options): File?

File.openRead(std::String path): File?
File.openRead(char[] path): File?
File.openWrite(std::String path): File?
File.openWrite(char[] path): File?
File.openAppend(std::String path): File?
File.openAppend(char[] path): File?
File.create(std::String path): File?
File.create(char[] path): File?

File.createTemp(std::String prefix): File?
File.createTemp(char[] prefix): File?
```

`openWrite` creates or truncates. `openAppend` creates if needed and appends.
`createTemp` creates a file under `Path.tempDirectory()` and stores the generated
path in `File.path`.

## Handle API

```copl
std::String path
bool isOpen(): bool
int getFd(): int

int read(byte[] buffer, int length): int
int read(byte[] buffer, int offset, int length): int
int write(byte[] data, int length): int
int write(byte[] data, int offset, int length): int
int writeText(std::String text): int
int writeText(char[] text): int
bool writeAll(byte[] data, int length): bool

std::String? readLine(int maxBytes): std::String?
FileData? readAll(int maxBytes): FileData?
std::String? readText(int maxBytes): std::String?

bool seek(int offset, SeekOrigin origin): bool
int tell(): int
int getSize(): int
bool setLength(int length): bool

bool flush(): bool
bool sync(): bool
void close()
```

Behavior:

- `read` returns bytes read, `0` at EOF, and `-1` on error.
- `write` returns bytes written and `-1` on error.
- `writeAll` loops until the full length is written.
- `readLine` strips `\n` and ignores `\r`.
- `readAll` returns `null` on error or when `maxBytes` is exceeded.
- `readText` converts one byte to one character. It does not decode UTF-8.
- `getSize` uses `fstat` and does not change the file position.
- `sync` calls `fsync`; `flush` is a no-op because I/O is descriptor-based.
- `close` is idempotent. The finalizer calls `close`.

After failure, call `io::Fs.lastError()` for the `FsError`.

## Example

```copl
import copl.io.file;
import copl.io.fs;
import copl.string;

File? maybeFile = File.openWrite(new String("notes.txt"));
if(maybeFile != null) {
    File file = maybeFile;
    byte[3] data = [1, 2, 3];
    if(file.writeAll(data, 3)) {
        file.sync();
    }
    file.close();
}
```

## Limitations

- POSIX descriptors only.
- Handles are not synchronized across tasks.
- No locking, memory mapping, or asynchronous I/O.
