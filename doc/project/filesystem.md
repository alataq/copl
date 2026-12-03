# Filesystem modules

## Status

Core filesystem support is implemented without compiler or runtime changes:

- POSIX file descriptors: open, close, read, write, seek, fsync, truncate
- metadata via `stat`, `lstat`, and `fstat`
- directory iteration
- path parsing and standard Linux/XDG directories
- file and directory mutation helpers
- temporary files and directories
- thread-local error mapping

Not implemented yet:

- symlink creation and `readlink`
- `realpath`
- chmod and timestamp mutation
- atomic write helper
- Windows support
- asynchronous I/O, watchers, locking, mmap, ACLs, and xattrs

The design and phase breakdown remain in
`doc/project/filesystem-plan.md`.

## Module layout

```text
modules/copl/io/fs_native.copl   internal POSIX C wrappers
modules/copl/io/fs_error.copl    FsError, FsErrorKind
modules/copl/io/path.copl        Path
modules/copl/io/file.copl        File, OpenOptions, FileData, SeekOrigin
modules/copl/io/directory.copl   Directory, DirEntry
modules/copl/io/metadata.copl    Metadata, FileType
modules/copl/io/fs.copl          aggregate import and Fs helpers
```

Public types live in namespace `io`. Imports are flat:

```copl
import copl.io.fs;
import copl.io.file;
import copl.io.path;
import copl.io.directory;
import copl.io.metadata;
```

## Design

- C helpers are declared with `cinclude` and `cinline`.
- The helper class is a private extern class named `FsNative`.
- Paths are copied to NUL-terminated C buffers using explicit COPL lengths.
- `stat` and `readdir` results are stored in thread-local C snapshots and read
  immediately by COPL getters.
- Error state is thread-local and cleared at the start of each native operation.
- Whole-file binary reads use `FileData?`; nullable arrays are not used.
- File and directory handles close deterministically and through finalizers.

## Testing

`tests/fs.test.ts` builds temporary projects against `modules/` and runs:

- path and standard-directory checks
- environment overrides for `HOME`, `TMPDIR`, and XDG paths
- text and binary file round trips
- metadata, directory listing, append, seek, rename, copy
- error mapping and recursive removal
- temporary file and directory creation

The tests require a C compiler and a POSIX filesystem. They skip on Windows.

## Compatibility

The implementation targets Linux and POSIX. It uses:

- `open`, `close`, `read`, `write`, `lseek`, `fsync`, `ftruncate`
- `stat`, `lstat`, `fstat`
- `opendir`, `readdir`, `closedir`
- `mkstemp`, `mkdtemp`
- `getcwd`, `chdir`, `getpwuid`
- XDG environment variables

Optional flags such as `O_CLOEXEC` are guarded by the C preprocessor.
