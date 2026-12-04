# `list` namespace

## Purpose

Collection types that share the `list` namespace.

The collections are independent classes. There is no common `List` interface;
each class exposes the operations that fit its data structure.

## Modules

- `copl.list.linked` — `LinkedList<t>`
- `copl.list.map` — `Map<k, v>`
- `copl.list.set` — `Set<t>`

## Import

```copl
import copl.list.linked;
import copl.list.map;
import copl.list.set;
```

## Notes

- `Map` and `Set` use linear equality search; there is no hashing yet.
- `LinkedList` nodes are GC-managed.
- `Map`, `Set`, and `Vector` defer hole compaction to `__cleanup`.
- array-backed collections use nullable slots and clear them with `null`.
