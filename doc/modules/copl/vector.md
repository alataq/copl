# `std::Vector`

## Purpose

Growable, GC-managed sequence of `t` values.

`Vector` keeps removed slots as holes until `__cleanup` compacts them. Queries
always report the logical contents, even before compaction.

## Import

```copl
import copl.vector;
```

## Constructors

```copl
new Vector<t>()
new Vector<t>(Vector<t> other)
```

The copy constructor copies the backing storage and logical state.

## API

```copl
add(t value)
bool remove(t value)
int getLength()
bool isEmpty()
bool contains(t value)
t get(int index)
t[] toArray()
```

- `add` appends a value and grows the backing arrays when full.
- `remove` removes the first matching value by marking its slot as a hole. It
  does not shift elements.
- `getLength` returns the number of live elements, not the backing capacity and
  not the number of storage slots.
- `get` is bounds-checked against the live length. When holes exist, it maps the
  logical index to the corresponding live slot.
- `toArray` returns exactly the live elements.
- `contains` ignores holes.

## Compaction

```copl
internal __cleanup()
```

The GC calls `__cleanup` for live vectors. It compacts holes, clears stale
trailing references, and resets the logical length. Removal does not compact, so
normal add/remove workloads avoid per-removal shifting.

## Runtime notes

- backing storage starts at 64 slots and doubles on growth
- backing slots are nullable and are initialized and cleared with `null`
- removed values remain reachable until `__cleanup` runs
- `get` uses the fast O(1) path while no holes are pending
- `get` is O(n) while holes are pending, until `__cleanup` compacts them
- the class is not thread-safe
