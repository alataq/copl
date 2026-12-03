# `io::Path`

## Purpose

Lexical path helpers and standard Linux/XDG directory lookup.

## Import

```copl
import copl.io.path;
```

## Basic helpers

```copl
separator(): std::String
pathListSeparator(): std::String
isAbsolute(std::String path): bool
join(std::String left, std::String right): std::String
baseName(std::String path): std::String
dirName(std::String path): std::String
extension(std::String path): std::String
stem(std::String path): std::String
normalize(std::String path): std::String
absolute(std::String path): std::String
root(): std::String
```

`char[]` overloads are provided for `isAbsolute`, `join`, `baseName`,
`dirName`, `extension`, `stem`, `normalize`, and `absolute`.

Behavior:

- POSIX separator is `/`; path-list separator is `:`.
- `join` returns the right side when it is absolute; otherwise it inserts one
  separator.
- `baseName` ignores a trailing slash except for the root path.
- `dirName` returns `.` for a relative name with no separator.
- `extension` includes the leading dot. Dotfiles such as `.bashrc` have no
  extension. `stem` removes the extension.
- `normalize` is lexical: it collapses repeated separators, removes `.`, and
  resolves `..`. Leading `..` components are preserved for relative paths.
- `absolute` prepends the current directory and normalizes lexically.
- `root()` returns `/`.
- None of these helpers touch the filesystem except `currentDirectory`,
  `absolute`, and `home`.

## Runtime directories

```copl
currentDirectory(): std::String
home(): std::String
tempDirectory(): std::String
```

- `currentDirectory` uses `getcwd`, falling back to `.`.
- `home` uses `$HOME`, then the passwd entry for the current uid.
- `tempDirectory` uses `$TMPDIR`, `$TMP`, `$TEMP`, then `/tmp`.

## XDG base directories

```copl
configHome(): std::String
configDirectories(): std::Vector<std::String>
cacheHome(): std::String
dataHome(): std::String
dataDirectories(): std::Vector<std::String>
stateHome(): std::String
runtimeDirectory(): std::String
```

Fallbacks:

```text
configHome         $XDG_CONFIG_HOME, then $HOME/.config
configDirectories  $XDG_CONFIG_DIRS, then /etc/xdg
cacheHome          $XDG_CACHE_HOME, then $HOME/.cache
dataHome           $XDG_DATA_HOME, then $HOME/.local/share
dataDirectories    $XDG_DATA_DIRS, then /usr/local/share and /usr/share
stateHome          $XDG_STATE_HOME, then $HOME/.local/state
runtimeDirectory   $XDG_RUNTIME_DIR, then tempDirectory()
```

`configDirectories` and `dataDirectories` split the environment value on `:`
and skip empty segments.

## User directories

```copl
desktop(): std::String
documents(): std::String
downloads(): std::String
music(): std::String
pictures(): std::String
videos(): std::String
templates(): std::String
publicShare(): std::String
```

Fallbacks:

```text
desktop      $XDG_DESKTOP_DIR,      then $HOME/Desktop
documents    $XDG_DOCUMENTS_DIR,    then $HOME/Documents
downloads    $XDG_DOWNLOAD_DIR,     then $HOME/Downloads
music        $XDG_MUSIC_DIR,        then $HOME/Music
pictures     $XDG_PICTURES_DIR,     then $HOME/Pictures
videos       $XDG_VIDEOS_DIR,       then $HOME/Videos
templates    $XDG_TEMPLATES_DIR,    then $HOME/Templates
publicShare  $XDG_PUBLICSHARE_DIR,  then $HOME/Public
```

These helpers return normalized-looking absolute strings but do not check that
the directories exist. Reading `user-dirs.dirs` is not implemented yet.

## Limitations

- POSIX only. Windows path rules are not implemented.
- No percent decoding or Unicode normalization.
- Symlink resolution is not part of `absolute`; use `Fs.realPath` when it lands.
