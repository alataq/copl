# `list::Map`

## Purpose

Array-backed key/value map with linear equality search.

## Import

```copl
import copl.list.map;
```

## Constructors

```copl
new Map<k, v>()
new Map<k, v>(Map<k, v> other)
```

## API

```copl
int getLength()
bool isEmpty()
bool contains(k key)
bool put(k key, v value)
v get(k key, v fallback)
bool remove(k key)
k[] toKeys()
v[] toValues()
void clear()
```

- `put` returns `true` when a new key is inserted and `false` when an existing
  key is replaced.
- `get` returns `fallback` when the key is absent.
- `remove` removes the first matching key.
- `toKeys` and `toValues` return the live entries in insertion order, ignoring
  removed entries.

## Compaction

```copl
internal __cleanup()
```

Removal marks a slot as a hole. The GC calls `__cleanup` to compact holes and
clear stale references. Removal does not shift entries.

## Runtime notes

- keys and values are stored in parallel nullable backing arrays
- cleared slots are reset to `null`
- backing storage starts at 64 slots and doubles on growth
- all lookups are O(n); there is no hashing
- equality uses `==` for `k`
- the class is not thread-safe
