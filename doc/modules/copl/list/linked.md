# `list::LinkedList`

## Purpose

Singly linked list with a head, tail, and length.

## Import

```copl
import copl.list.linked;
```

## Constructors

```copl
new LinkedList<t>()
new LinkedList<t>(LinkedList<t> other)
```

The copy constructor appends a copy of each element from `other`.

## API

```copl
int getLength()
bool isEmpty()
void add(t value)
void addFirst(t value)
t get(int index)
bool contains(t value)
bool remove(t value)
bool removeAt(int index)
t[] toArray()
void clear()
```

- `add` appends to the tail.
- `addFirst` prepends to the head.
- `get` is bounds-checked against the live length.
- `remove` removes the first matching value.
- `removeAt` removes the element at the given index.
- `clear` drops all nodes.

## Runtime notes

- each element is stored in a GC-managed `ListNode<t>`
- operations that traverse the list are O(n)
- `add`, `addFirst`, `isEmpty`, and `getLength` are O(1)
- the class is not thread-safe
