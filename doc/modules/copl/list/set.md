# `list::Set`

## Purpose

Array-backed set with unique elements and linear equality search.

## Import

```copl
import copl.list.set;
```

## Constructors

```copl
new Set<t>()
new Set<t>(Set<t> other)
```

## API

```copl
int getLength()
bool isEmpty()
bool contains(t value)
bool add(t value)
bool remove(t value)
t[] toArray()
void clear()
```

- `add` returns `false` when the value is already present.
- `remove` removes the first matching value.
- `toArray` returns the live elements in insertion order, ignoring removed
  entries.

## Compaction

```copl
internal __cleanup()
```

Removal marks a slot as a hole. The GC calls `__cleanup` to compact holes and
clear stale references. Removal does not shift entries.

## Runtime notes

- backing storage starts at 64 slots and doubles on growth
- backing slots are nullable and cleared with `null`
- all lookups are O(n); there is no hashing
- equality uses `==` for `t`
- the class is not thread-safe
