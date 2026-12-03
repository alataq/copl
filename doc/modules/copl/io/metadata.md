# `io::Metadata`

## Purpose

File status information from `stat`, `lstat`, and `fstat`.

## Import

```copl
import copl.io.metadata;
```

## `FileType`

```copl
public enum FileType {
    File,
    Directory,
    Symlink,
    Other
}
```

## `Metadata`

```copl
public io::FileType type;
public int size;
public int mode;
public int uid;
public int gid;
public int modifiedSeconds;
public int modifiedNanoseconds;

Metadata()

static fromPath(std::String path, bool follow): Metadata?
static fromPath(char[] path, bool follow): Metadata?
static fromFd(int fd): Metadata?

bool isFile(): bool
bool isDirectory(): bool
bool isSymlink(): bool
```

Behavior:

- `fromPath` uses `stat` when `follow` is true and `lstat` otherwise.
- `fromFd` uses `fstat`.
- Failures return `null` and set `Fs.lastError()`.
- `mode` is the raw POSIX mode. Permission helpers are not implemented yet.

## Limitations

- POSIX metadata only.
- No ACL, xattr, birthtime, or device/inode fields yet.
