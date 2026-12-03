# `io::Directory`

## Purpose

Directory iteration with entry type information.

## Import

```copl
import copl.io.directory;
```

## `DirEntry`

```copl
public std::String name;
public std::String path;
public io::FileType type;

DirEntry(std::String name, std::String path, io::FileType type)

bool isFile(): bool
bool isDirectory(): bool
bool isSymlink(): bool
io::Metadata? metadata(): io::Metadata?
```

`path` is the opened directory path joined with `name`. `metadata` uses `lstat`
so symlinks are not followed.

## `Directory`

```copl
public std::String path

Directory.open(std::String path): Directory?
Directory.open(char[] path): Directory?
Directory.createTemp(std::String prefix): Directory?
Directory.createTemp(char[] prefix): Directory?

DirEntry? next(): DirEntry?
bool isOpen(): bool
void close()
```

Behavior:

- `next` skips `.` and `..`.
- `next` returns `null` at end of directory or on error. After a failed call,
  `io::Fs.lastError()` reports the error; at clean EOF it returns `null`.
- Entry types come from `d_type` and fall back to `lstat` when the platform
  reports an unknown type.
- Iteration order is filesystem order and is not sorted.
- `close` is idempotent. The finalizer calls `close`.
- `createTemp` creates a directory under `Path.tempDirectory()` and stores the
  generated path in `Directory.path`.

## Example

```copl
import copl.io.console;

Directory? maybeDirectory = Directory.open(new String("."));
if(maybeDirectory != null) {
    Directory directory = maybeDirectory;
    for(;;) {
        DirEntry? maybeEntry = directory.next();
        if(maybeEntry != null) {
            DirEntry entry = maybeEntry;
            if(entry.isFile()) {
                io::Console.println(entry.name);
            }
        } else {
            break;
        }
    }
    directory.close();
}
```

## Limitations

- POSIX directory handles only.
- No filtering, globbing, or sorting.
- No recursive walker in this module.
