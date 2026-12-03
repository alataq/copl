# `io::Fs`

## Purpose

Aggregate filesystem entry point: error reporting, metadata, directory listing,
file convenience helpers, mutation, and temporary paths.

## Import

```copl
import copl.io.fs;
```

The aggregate imports:

- `io::Path`
- `io::File`, `io::OpenOptions`, `io::FileData`, `io::SeekOrigin`
- `io::Directory`, `io::DirEntry`
- `io::Metadata`, `io::FileType`
- `io::FsError`, `io::FsErrorKind`

Individual modules can be imported directly with `copl.io.path`,
`copl.io.file`, `copl.io.directory`, and `copl.io.metadata`.

## Errors

```copl
FsError? lastError()
FsErrorKind kindFromValue(int value)
```

`lastError` returns `null` after a successful native operation and after clean
EOF. Native error state is thread-local.

Kinds:

```text
None, InvalidPath, NotFound, PermissionDenied, AlreadyExists,
NotDirectory, IsDirectory, NotEmpty, Busy, ReadOnly, NoSpace,
FileTooLarge, TooManyOpenFiles, SymlinkLoop, NameTooLong,
CrossDevice, Unsupported, Closed, Io
```

`FsError` carries `kind`, POSIX `code`, and `message`.

## Query

```copl
bool changeDir(std::String path): bool
bool changeDir(char[] path): bool
bool exists(std::String path): bool
bool exists(char[] path): bool

Metadata? stat(std::String path): Metadata?
Metadata? stat(char[] path): Metadata?
Metadata? lstat(std::String path): Metadata?
Metadata? lstat(char[] path): Metadata?
```

`stat` follows symlinks; `lstat` does not.

## Mutation

```copl
bool createDir(std::String path): bool
bool createDir(char[] path): bool
bool createDirAll(std::String path): bool
bool createDirAll(char[] path): bool

bool removeFile(std::String path): bool
bool removeFile(char[] path): bool
bool removeDir(std::String path): bool
bool removeDir(char[] path): bool
bool removeDirAll(std::String path): bool
bool removeDirAll(char[] path): bool

bool rename(std::String from, std::String to): bool
bool rename(char[] from, char[] to): bool
bool copyFile(std::String from, std::String to): bool
bool copyFile(char[] from, char[] to): bool
```

`createDirAll` treats an existing directory as success. `removeDirAll` uses
`lstat` and removes symlinks as links, never as their targets. `copyFile`
streams through a fixed buffer.

## Whole-file helpers

```copl
FileData? readFile(std::String path, int maxBytes): FileData?
std::String? readFileText(std::String path, int maxBytes): std::String?
bool writeFile(std::String path, byte[] data, int length): bool
bool writeFileText(std::String path, std::String text): bool
bool writeFileText(std::String path, char[] text): bool
```

`readFile` and `readFileText` return `null` on error or when `maxBytes` is
exceeded. `writeFile` creates or truncates.

## Directory listing

```copl
std::Vector<DirEntry>? readDir(std::String path): std::Vector<DirEntry>?
std::Vector<DirEntry>? readDir(char[] path): std::Vector<DirEntry>?
```

Returns `null` on error and an empty vector for an empty directory. Order is
filesystem order.

## Temporary paths

```copl
File? createTempFile(std::String prefix): File?
Directory? createTempDir(std::String prefix): Directory?
```

Both use `Path.tempDirectory()` and expose the generated path through
`File.path` or `Directory.path`.

## Example

```copl
import copl.io.console;
import copl.io.fs;
import copl.string;

String path = Path.join(Path.tempDirectory(), new String("copl-demo.txt"));
if(!Fs.writeFileText(path, new String("hello"))) {
    FsError? maybeError = Fs.lastError();
    if(maybeError != null) {
        FsError error = maybeError;
        io::Console.println(error.message);
    }
}

String? maybeText = Fs.readFileText(path, 1024);
if(maybeText != null) {
    String text = maybeText;
    io::Console.println(text);
}

Fs.removeFile(path);
```

## Limitations

- POSIX only.
- No symlink creation/readlink, chmod, timestamps, atomic write helper, file
  watching, locking, or asynchronous I/O yet.
- Errors are reported through thread-local state, not exceptions.
