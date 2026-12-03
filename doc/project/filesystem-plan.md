# Filesystem modules plan

## Status

Core implementation landed in `modules/copl/io`. Implemented: native POSIX
wrappers, error mapping, paths and standard paths, file I/O, metadata,
directories, mutation helpers, and temporary files.

Remaining: symlink/permission/timestamp helpers, atomic-write convenience, and
Windows support. This document remains the design and phase plan.

This document proposes a POSIX filesystem library implemented entirely in COPL
modules with inline C helpers. It does not require compiler or runtime changes.

## Namespace and layout

Public types use the `io` namespace (`io::File`, `io::Directory`, `io::Path`,
`io::Fs`, and related types), matching `io::Console`. Each module lives directly
under `copl.io`:

```text
modules/copl/io/fs_native.copl      internal POSIX C wrappers
modules/copl/io/fs_error.copl       FsError, FsErrorKind
modules/copl/io/path.copl           Path helpers
modules/copl/io/file.copl           File, OpenOptions, FileData, SeekOrigin
modules/copl/io/directory.copl      Directory, DirEntry
modules/copl/io/metadata.copl       Metadata, FileType
modules/copl/io/fs.copl             aggregate import and Fs helpers
```

Internal modules are importable directly:

```copl
import copl.io.file;
import copl.io.path;
import copl.io.directory;
import copl.io.metadata;
```

Users import the whole library with:

```copl
import copl.io.fs;
```

`io.console` remains separate. `io.fs` is the aggregate filesystem entry point.

## Goals

- byte-oriented file I/O with explicit open modes
- streaming reads and writes into caller-owned buffers
- bounded convenience reads for callers that want the whole file
- text helpers without encoding detection
- directory iteration and recursive helpers
- lexical path operations plus absolute-path resolution
- `stat`/`lstat` metadata
- POSIX error mapping with explicit kinds
- deterministic close and GC finalization
- no compiler or runtime changes
- Linux/POSIX first

## Non-goals for the first implementation

- Windows support
- asynchronous file I/O
- file watching or inotify
- memory-mapped files
- file locking
- ACLs, extended attributes, or xattrs
- sandboxing or path allowlists
- automatic text encoding detection
- virtual filesystems or archive filesystems
- network filesystem-specific behavior
- recursive copy that preserves every metadata field in phase 1

## Language constraints

These constraints affect the API shape:

- `T?` works safely for class references such as `std::String?`, `File?`, and
  `Metadata?`.
- Nullable arrays such as `byte[]?` are avoided. Returning `null` from a
  `copl_array`-typed function does not compile correctly.
- Whole-file binary reads use a wrapper class, for example `FileData?`, instead
  of `byte[]?`.
- C array parameters do not carry a length in the C signature. Path wrappers
  accept `char[] path` plus an explicit `int pathLength` and copy to a
  NUL-terminated buffer in C.
- Classes are references. A `File` handle is shared when its reference is
  copied. Do not use one handle concurrently from multiple tasks.
- Blocking I/O only. Use tasks or separate processes for concurrency.

## Error model

Use a native thread-local error record, following the networking modules:

```copl
public enum FsErrorKind {
    None,
    InvalidPath,
    NotFound,
    PermissionDenied,
    AlreadyExists,
    NotDirectory,
    IsDirectory,
    NotEmpty,
    Busy,
    ReadOnly,
    NoSpace,
    FileTooLarge,
    TooManyOpenFiles,
    SymlinkLoop,
    NameTooLong,
    CrossDevice,
    Unsupported,
    Closed,
    Io
}

public class FsError {
    public FsErrorKind kind;
    public int code;
    public std::String message;
}
```

`Fs.lastError(): FsError?` returns `null` after a successful operation and after
a clean EOF.

Native helpers clear the recorded error at the start of each operation, store
`errno` on failure, and expose:

```text
copl_io_fs_last_error()          // int errno or 0
copl_io_fs_last_error_kind()     // int matching FsErrorKind
copl_io_fs_last_error_message()  // char[]
```

Mapping:

```text
ENOENT                 -> NotFound
EACCES, EPERM          -> PermissionDenied
EEXIST                 -> AlreadyExists
ENOTDIR                -> NotDirectory
EISDIR                 -> IsDirectory
ENOTEMPTY              -> NotEmpty
EBUSY                  -> Busy
EROFS                  -> ReadOnly
ENOSPC, EDQUOT         -> NoSpace
EFBIG                  -> FileTooLarge
EMFILE, ENFILE         -> TooManyOpenFiles
ELOOP                  -> SymlinkLoop
ENAMETOOLONG           -> NameTooLong
EXDEV                  -> CrossDevice
ENOSYS, ENOTSUP        -> Unsupported
other nonzero values   -> Io
```

A closed handle reports `Closed` without touching the native layer.

## Path API

```copl
public class Path {
    public static std::String separator();
    public static std::String pathListSeparator();
    public static bool isAbsolute(std::String path);

    public static std::String join(std::String left, std::String right);
    public static std::String baseName(std::String path);
    public static std::String dirName(std::String path);
    public static std::String extension(std::String path);
    public static std::String stem(std::String path);

    public static std::String normalize(std::String path);
    public static std::String absolute(std::String path);
    public static std::String root();

    public static std::String currentDirectory();
    public static std::String home();
    public static std::String tempDirectory();

    public static std::String configHome();
    public static std::Vector<std::String> configDirectories();
    public static std::String cacheHome();
    public static std::String dataHome();
    public static std::Vector<std::String> dataDirectories();
    public static std::String stateHome();
    public static std::String runtimeDirectory();

    public static std::String desktop();
    public static std::String documents();
    public static std::String downloads();
    public static std::String music();
    public static std::String pictures();
    public static std::String videos();
    public static std::String templates();
    public static std::String publicShare();
}
```

Rules:

- POSIX separator is `/`; the path-list separator is `:`.
- `join` returns `right` when `right` is absolute; otherwise it inserts one
  separator at the boundary.
- `baseName` returns the last component. A trailing slash is ignored except for
  the root path.
- `dirName` returns the parent, or `.` for a relative name with no separator.
- `extension` includes the leading dot. Dotfiles such as `.bashrc` have no
  extension. `stem` removes the extension.
- `normalize` is lexical only: collapse repeated separators, remove `.`, and
  resolve `..` without touching the filesystem. Leading `..` components are
  preserved for relative paths.
- `absolute` prepends the current directory and normalizes lexically.
- `root` returns `/` on POSIX.
- `currentDirectory` uses `getcwd`.
- Symlink resolution is separate: `Fs.realPath` uses `realpath` in a later
  phase.

Provide `char[]` overloads for common path entry points so literals do not
require `new String(...)` at every call site.

## Standard paths

The standard-path helpers follow the XDG base directory and XDG user directory
conventions on Linux. They return normalized absolute strings and do not
guarantee that a directory exists.

Environment and fallbacks:

```text
home()              $HOME, then passwd entry for the current uid
tempDirectory()     $TMPDIR, $TMP, $TEMP, then /tmp
configHome()        $XDG_CONFIG_HOME, then $HOME/.config
configDirectories() $XDG_CONFIG_DIRS, then /etc/xdg
cacheHome()         $XDG_CACHE_HOME, then $HOME/.cache
dataHome()          $XDG_DATA_HOME, then $HOME/.local/share
dataDirectories()   $XDG_DATA_DIRS, then /usr/local/share and /usr/share
stateHome()         $XDG_STATE_HOME, then $HOME/.local/state
runtimeDirectory()  $XDG_RUNTIME_DIR, then tempDirectory()
```

User directories:

```text
desktop()      $XDG_DESKTOP_DIR,      then $HOME/Desktop
documents()    $XDG_DOCUMENTS_DIR,    then $HOME/Documents
downloads()    $XDG_DOWNLOAD_DIR,     then $HOME/Downloads
music()        $XDG_MUSIC_DIR,        then $HOME/Music
pictures()     $XDG_PICTURES_DIR,     then $HOME/Pictures
videos()       $XDG_VIDEOS_DIR,       then $HOME/Videos
templates()    $XDG_TEMPLATES_DIR,    then $HOME/Templates
publicShare()  $XDG_PUBLICSHARE_DIR,  then $HOME/Public
```

`configDirectories` and `dataDirectories` split their environment values on
`:` and skip empty segments.

The first implementation reads environment variables directly. Reading
`$XDG_CONFIG_HOME/user-dirs.dirs` for user directories is a phase 4
enhancement. If the home directory cannot be determined, home-dependent helpers
return their best lexical fallback or an empty string rather than throwing.

## File API

```copl
public enum SeekOrigin {
    Start,
    Current,
    End
}

public class OpenOptions {
    public bool read;
    public bool write;
    public bool append;
    public bool create;
    public bool createNew;
    public bool truncate;
    public bool noFollow;

    public OpenOptions();

    public static OpenOptions readOnly();
    public static OpenOptions writeOnly();
    public static OpenOptions readWrite();
    public static OpenOptions appendOnly();
    public static OpenOptions createOnly();
}

public class FileData {
    public byte[] data;
    public int length;

    public FileData(byte[] data, int length);
}

public class File {
    public std::String path;

    public static File? open(std::String path, OpenOptions options);
    public static File? openRead(std::String path);
    public static File? openWrite(std::String path);
    public static File? openAppend(std::String path);
    public static File? create(std::String path);

    public bool isOpen();
    public int getFd();

    public int read(byte[] buffer, int length);
    public int write(byte[] data, int length);
    public int writeText(std::String text);
    public int writeText(char[] text);
    public bool writeAll(byte[] data, int length);

    public std::String? readLine(int maxBytes);
    public FileData? readAll(int maxBytes);
    public std::String? readText(int maxBytes);

    public bool seek(int offset, SeekOrigin origin);
    public int tell();
    public int getSize();
    public bool setLength(int length);

    public bool flush();
    public bool sync();
    public void close();
    internal __finalize();
}
```

Semantics:

- `read` returns bytes read, `0` at EOF, and `-1` on error.
- `write` returns bytes written and `-1` on error.
- `readAll` returns `null` on error or when `maxBytes` is exceeded. It never
  returns a nullable array.
- `readLine` excludes `\n` and strips a trailing `\r`. It returns `null` at EOF
  before any byte or on error. `Fs.lastError()` distinguishes EOF from failure.
- `flush` calls `fflush` semantics only when needed; this implementation is
  descriptor-based, so `flush` is a no-op that returns `true`. `sync` calls
  `fsync`.
- `close` is idempotent.
- `__finalize` calls `close`.
- `OpenOptions` validation rejects combinations with neither `read` nor
  `write`, and `createNew` with `truncate`.

Text helpers convert one byte to one character and back. They preserve raw
bytes but do not validate or decode UTF-8.

Each public path-taking method gets a `char[]` overload where that improves
literal ergonomics.

## Directory and metadata API

```copl
public enum FileType {
    File,
    Directory,
    Symlink,
    Other
}

public class Metadata {
    public FileType type;
    public int size;
    public int mode;
    public int uid;
    public int gid;
    public int modifiedSeconds;
    public int modifiedNanoseconds;

    public bool isFile();
    public bool isDirectory();
    public bool isSymlink();
}

public class DirEntry {
    public std::String name;
    public std::String path;
    public FileType type;

    public bool isFile();
    public bool isDirectory();
    public bool isSymlink();
    public Metadata? metadata();
}

public class Directory {
    public std::String path;

    public static Directory? open(std::String path);

    public DirEntry? next();
    public bool isOpen();
    public void close();
    internal __finalize();
}
```

Semantics:

- `Directory.next()` skips `.` and `..`.
- `next()` returns `null` at end of directory or on error. `Fs.lastError()`
  distinguishes the two cases.
- `DirEntry.path` is the directory path joined with the entry name.
- `DirEntry.type` uses `d_type` when available and falls back to `lstat` when
  the platform reports `DT_UNKNOWN` or another unknown type.
- `Fs.stat` follows symlinks; `Fs.lstat` does not.
- Directory order is filesystem order and is not sorted.

## Fs convenience API

```copl
public class Fs {
    public static FsError? lastError();

    public static bool changeDir(std::String path);
    public static bool exists(std::String path);

    public static Metadata? stat(std::String path);
    public static Metadata? lstat(std::String path);

    public static bool createDir(std::String path);
    public static bool createDirAll(std::String path);
    public static bool removeFile(std::String path);
    public static bool removeDir(std::String path);
    public static bool removeDirAll(std::String path);
    public static bool rename(std::String from, std::String to);
    public static bool copyFile(std::String from, std::String to);

    public static FileData? readFile(std::String path, int maxBytes);
    public static std::String? readFileText(std::String path, int maxBytes);
    public static bool writeFile(std::String path, byte[] data, int length);
    public static bool writeFileText(std::String path, std::String text);

    public static std::Vector<DirEntry>? readDir(std::String path);

    public static File? createTempFile(std::String prefix);
    public static Directory? createTempDir(std::String prefix);
}
```

Implementation notes:

- `readFile` opens, reads at most `maxBytes`, and closes on every path.
- `writeFile` creates or truncates and writes the full buffer.
- `copyFile` streams through a fixed-size buffer. It does not follow symlinks
  for the source after the initial open.
- `removeDirAll` uses `lstat` and removes symlinks as links, never as their
  targets.
- `createDirAll` creates parents as needed and treats an existing directory as
  success.
- `readDir` returns `null` on error and an empty vector for an empty directory.
- `exists` returns `false` when the path is absent. Permission errors still set
  `Fs.lastError()`.
- `createTempFile` and `createTempDir` use `mkstemp`/`mkdtemp` in
  `Path.tempDirectory()` and expose the generated path through `File.path` /
  `Directory.path`.

## Native layer

`native.copl` uses POSIX headers:

```text
errno.h, fcntl.h, unistd.h, sys/stat.h, sys/types.h, dirent.h,
stdlib.h, string.h, stdio.h, time.h, limits.h, pwd.h
```

Private `C` extern methods:

```text
copl_io_fs_open(char[] path, int pathLength, int flags, int mode)
copl_io_fs_close(int fd)
copl_io_fs_read(int fd, byte[] buffer, int length)
copl_io_fs_write(int fd, byte[] buffer, int length)
copl_io_fs_lseek(int fd, int offset, int whence)
copl_io_fs_fsync(int fd)
copl_io_fs_ftruncate(int fd, int length)
copl_io_fs_fstat(int fd)
copl_io_fs_stat(char[] path, int pathLength, int follow)
copl_io_fs_mkdir(char[] path, int pathLength, int mode)
copl_io_fs_unlink(char[] path, int pathLength)
copl_io_fs_rmdir(char[] path, int pathLength)
copl_io_fs_rename(char[] from, int fromLength, char[] to, int toLength)
copl_io_fs_opendir(char[] path, int pathLength)
copl_io_fs_readdir(int handle)
copl_io_fs_closedir(int handle)
copl_io_fs_getcwd()
copl_io_fs_home_directory()
copl_io_fs_chdir(char[] path, int pathLength)
copl_io_fs_realpath(char[] path, int pathLength)
copl_io_fs_mkstemp(char[] prefix, int prefixLength)
copl_io_fs_mkdtemp(char[] prefix, int prefixLength)
```

Additional helpers:

```text
copl_io_fs_last_error()
copl_io_fs_last_error_kind()
copl_io_fs_last_error_message()
copl_io_fs_last_stat_type()
copl_io_fs_last_stat_size()
copl_io_fs_last_stat_mode()
copl_io_fs_last_stat_uid()
copl_io_fs_last_stat_gid()
copl_io_fs_last_stat_modified_seconds()
copl_io_fs_last_stat_modified_nanoseconds()
copl_io_fs_last_dirent_type()
```

Implementation details:

- Copy `char[]` paths into a temporary NUL-terminated buffer using the explicit
  length, then call the POSIX function.
- Free the temporary path buffer on every path.
- Store `stat` results in a `_Thread_local` snapshot. COPL reads the getters
  immediately after a successful call.
- Store the last `readdir` entry type in thread-local storage for the same
  reason.
- Cast `DIR*` to `int` for the COPL handle. `int` maps to `int64_t` on the
  supported platforms. Do not pass handles between threads.
- Open files with `O_CLOEXEC` when available.
- Use `O_NOFOLLOW` only when requested by `OpenOptions.noFollow`.
- Use `O_DIRECTORY` for `Directory.open`.
- Use `lstat` for `lstat`, symlink-safe deletion, and unknown `d_type` fallback.

## Security and lifetime

- This is a low-level library. It does not sandbox paths, restrict traversal, or
  protect against TOCTOU races.
- `noFollow` is opt-in. Default behavior follows symlinks like the POSIX
  functions.
- Recursive deletion never follows symlinks.
- Do not close a `File` while another task is using the same handle.
- Finalizers close leaked descriptors, but callers should close explicitly to
  release descriptors promptly.
- Error state is thread-local; file handles themselves are not synchronized.

## Platform support

Initial target: Linux and POSIX. Use feature guards for optional flags and
errno values. Windows support is a later phase and may require separate native
implementations for open, stat, directory iteration, and path rules.

## Testing plan

Add `tests/fs.test.ts` using the same temporary-project harness as
`tests/net.test.ts`. Tests must use temporary directories from the test harness
and must not touch user files.

Required cases:

- path join, base name, dir name, extension, stem, normalize, absolute
- standard paths with `HOME`, `TMPDIR`, XDG base directories, and XDG user
  directory overrides, plus documented fallbacks
- create directory, write text, read text, stat, list, rename, remove
- binary round trip for bytes `0..255`
- append mode, seek/tell, truncate, and `readLine`
- empty file EOF versus read error
- `readAll` limit enforcement
- duplicate create failure with `AlreadyExists`
- missing path with `NotFound`
- directory used as file with `IsDirectory`
- file used as directory with `NotDirectory`
- remove non-empty directory with `NotEmpty`
- recursive create and recursive removal
- symlink `lstat`/`stat` difference where the platform supports it
- recursive removal removes a symlink without touching its target
- `readDir` skips `.` and `..`
- spaces and non-ASCII bytes in path names
- closed handle reports `Closed`
- finalizer closes a leaked descriptor
- temp file and temp directory creation

Tests should skip cleanly when no C compiler or POSIX filesystem is available.

## Implementation phases

### Phase 0: foundation

- native open/close/read/write/stat/error helpers
- `FsErrorKind`, `FsError`, `Fs.lastError()`
- `Path` lexical helpers and standard-path helpers
- `OpenOptions`, basic `File`
- tests for paths, standard paths, errors, and binary round trips

### Phase 1: buffered file API

- `FileData`, `readAll`, `readLine`, text helpers
- `writeAll`, `seek`, `tell`, `getSize`, `setLength`, `sync`
- `Fs.readFile`, `Fs.writeFile`, and text convenience methods
- EOF and limit tests

### Phase 2: directories and metadata

- `Metadata`, `FileType`, `stat`, `lstat`
- `Directory`, `DirEntry`, `readDir`
- `exists`, `isFile`, `isDirectory`, `isSymlink` helpers
- directory and metadata tests

### Phase 3: mutation and paths

- `createDir`, `createDirAll`, `removeFile`, `removeDir`, `removeDirAll`
- `rename`, `copyFile`
- `changeDir`, `absolute`, `tempDirectory`, and standard-path helpers
- temp file and temp directory helpers
- recursive operation tests

### Phase 4: advanced POSIX features

- symlink creation and `readLink`
- `realPath`
- permissions and `chmod`
- timestamps
- `noFollow` hardening
- atomic writes through temporary file plus rename
- preserve mode on copy where requested

### Phase 5: platform expansion

- Windows implementation
- optional asynchronous facade over tasks
- optional watcher API

## Documentation

Add:

- `doc/modules/copl/io/fs.md` for the aggregate public API
- `doc/modules/copl/io/path.md`, including standard path fallbacks
- `doc/modules/copl/io/file.md`
- `doc/modules/copl/io/directory.md`
- `doc/modules/copl/io/metadata.md`
- `doc/project/filesystem.md` for status, layout, platform notes, and testing

Update `doc/modules/README.md` and any module index when the implementation
lands.

## Migration policy

This is a new library, so no compatibility wrapper is required. Keep text and
binary APIs separate from the start:

- `byte[]` for binary data
- `std::String` and `char[]` for text
- `FileData?` for whole-file binary reads
- no implicit encoding conversion
