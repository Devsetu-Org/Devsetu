## The read path
<!-- mode: read-only -->

The store now writes durably and flushes to SSTables. Reads are correct, and they get slower with every flush: a key that is not there is checked in every table. Range scans are gone, because a range is spread across the memtable and every file. This chapter fixes both. A **Bloom filter** on each table can say "this key is definitely not in here" and skip the disk read. A **merging iterator** stitches the memtable and every table into one ordered stream.

![LSM path chapter 4: memtable then many SSTables; filters skip, merge scans all](/lsm-tree/read-path/you-are-here.jpg)

> [!scope] This chapter's job
> Make point lookups skip tables that cannot hold the key, and make range scans work across the memtable and every table. Chapter 5 then reduces how many tables there are in the first place.

### Newest first, every time

`Get` checks the memtable, then each table from newest to oldest, and stops at the first one that is not `Missing`:

| Result in a table | Meaning | What Get does |
| --- | --- | --- |
| `Found` | the newest value for the key | return it |
| `Deleted` | the key was deleted after any older value | return "not found" |
| `Missing` | this table says nothing about the key | try the next older table |

That order is already correct. It is slow for the common case, a key that does not exist. With 50 tables, "not found" costs up to 50 block reads. One logical read became many physical ones. That is **read amplification**.

The memtable needs no filter. It is already in RAM, and its answer is exact. The filter sits in front of each **table**: before the chapter 3 lookup reads a block, `mayContain` asks the filter. A "no" is treated as `Missing` and the file is never touched. A "maybe" falls through to the one-block get you already wrote.

### Range scans need every source at once

A scan from `order:100` to `order:200` cannot ask one table at a time, and a Bloom filter cannot help it. The filter answers one key, not a range, and keys in the range are spread across the memtable and many tables. Some are overwritten, some are deleted. The answer has to be assembled from all of them, in key order, newest version first.

## Bloom filters
<!-- mode: read-and-implement tasks:4.1,4.2 -->

### Definitely not, or maybe

A set of every key in the table would answer exactly, and it would be about as big as the keys. Chapter 3 already refused an index that big. A **Bloom filter** spends a fixed handful of bits per key and gives up one direction of the answer.

| | A set of the keys | A Bloom filter |
| --- | --- | --- |
| "Not here" | always right | always right |
| "Here" | always right | sometimes wrong |
| Size | one copy of every key | about 10 bits per key |

It is an array of `m` bits and `k` hash functions. To add a key, hash it `k` ways and set those `k` bits. To query a key, check the same `k` bits.

![Bloom filter: a zero bit means definitely not; all ones means maybe](/lsm-tree/read-path/bloom.jpg)

- If any bit is 0, the key was **never** added. Nothing ever clears a bit, so this cannot be wrong. No false negatives.
- If all `k` bits are 1, the key was **probably** added. Other keys may have set those same bits. That is a false positive, and the only mistake allowed.

A false positive is cheap. `Get` reads the one block, the block says `Missing`, and the lookup continues. A false negative would be a lost key: the filter says "not here", the real value sits in the block, and the engine never reads it. That is why a filter you cannot decode must answer **yes, maybe**. When in doubt, pay for the block read.

Picture 16 bits and `k = 2`, just to see the rule. Adding `order:1` sets bits 3 and 11. Adding `order:2` sets bits 11 and 14.

| Query | Bits | Answer | What Get does |
| --- | --- | --- | --- |
| `order:1` | 3 and 11 are both 1 | maybe | read the block, find the value |
| `order:9` | 3 is 1, 7 is 0 | definitely not | skip the table, no disk read |
| `order:8` | 3 and 11 are both 1, set by the other keys | maybe, and wrong | read the block, get `Missing` |

The last row is the false positive. The middle row is the win: most keys that were never written look like `order:9`.

The real filter is larger, and the bit numbers come from the hash, not from this picture. The rule is the same. Each table's filter is written into the filter block chapter 3 left empty in the footer. The wiring is given: `Add` feeds every key to a builder, `Finish` writes the filter block between the data and the index, and `Open` loads it. A table whose filter handle is empty (length 0) has no filter, and `mayContain` answers yes so the block is always read.

### How many bits, how many hashes

`nBits` is `keys × bitsPerKey`, and at least 64 so a tiny table still has a real filter. That count is rounded up to whole bytes, and `m` is the actual number of bits in those bytes. Probes use `m`, so they stay inside the array. The last byte of the encoded filter is `k`, not a bit. A reader that was built with different settings can still query a filter it did not write.

| Bits per key | Best k | False-positive rate |
| --- | --- | --- |
| 4 | 2 | about 15% |
| 10 | 6 | about 1% |
| 16 | 11 | under 0.1% |

The best `k` is `bitsPerKey × ln 2 ≈ bitsPerKey × 0.69`. `numProbes` (given) computes that and clamps it to `[1, 30]`. This engine's default is 10 bits per key: about a 1% false-positive rate, about 1.25 bytes per key. More bits means fewer wasted block reads and a bigger filter block. The tests measure the rate; yours should land near the table.

Bit `i` lives in byte `i/8`, at position `i%8`, least significant bit first. Setting it is `filter[bit/8] |= 1 << (bit % 8)`. Testing it is the same mask against zero.

> [!tip] Two hashes are enough
> Computing k independent hashes is slow. Kirsch and Mitzenmacher showed that probe i = h1 + i·h2, from the two halves of one 64-bit hash, gives the same false-positive rate. `probe` (given) does exactly that, and LevelDB and RocksDB use the same trick. The hash itself is given: 64-bit FNV-1a plus a finalizer, so keys like `order:1` and `order:2` do not land on neighbouring bits.

<!-- lang: go -->
### `TODO(4.1)` — `Finish`

In `internal/bloom/bloom.go`. `nBits` (at least 64) is computed for you.

1. `nBytes := (nBits + 7) / 8` and `m := uint32(nBytes * 8)`.
2. `k := numProbes(b.bitsPerKey)`.
3. `filter := make([]byte, nBytes+1)` and `filter[nBytes] = byte(k)`. Storing k in the filter lets a reader decode a filter written with different settings.
4. For every `h` in `b.hashes` and every `i` in `[0, k)`: `bit := probe(h, uint32(i), m)`, then `filter[bit/8] |= 1 << (bit % 8)`.

### `TODO(4.2)` — `MayContain`

1. If `len(filter) < 2`, return true. A filter you cannot read must never hide a key.
2. `k := int(filter[len(filter)-1])`. If `k < 1 || k > maxProbes`, return true.
3. `m := uint32((len(filter) - 1) * 8)` and `h := hash(key)`.
4. For each `i` in `[0, k)`: `bit := probe(h, uint32(i), m)`. If `filter[bit/8]&(1<<(bit%8)) == 0`, return false.
5. Return true.
<!-- /lang -->
<!-- lang: python -->
### `TODO(4.1)` — `finish`

In `lsmkv/bloom/bloom.py`. `n_bits` (at least 64) is computed for you.

1. `n_bytes = (n_bits + 7) // 8` and `m = n_bytes * 8`.
2. `k = num_probes(self.bits_per_key)`.
3. `filt = bytearray(n_bytes + 1)` and `filt[n_bytes] = k`. Storing k in the filter lets a reader decode a filter written with different settings.
4. For every `h` in `self.hashes` and every `i` in `range(k)`: `bit = probe(h, i, m)`, then `filt[bit // 8] |= 1 << (bit % 8)`.
5. `return bytes(filt)`.

### `TODO(4.2)` — `may_contain`

1. If `len(filter_bytes) < 2`, return `True`. A filter you cannot read must never hide a key.
2. `k = filter_bytes[-1]`. If `k < 1` or `k > MAX_PROBES`, return `True`.
3. `m = (len(filter_bytes) - 1) * 8` and `h = hash64(key)`.
4. For each `i` in `range(k)`: `bit = probe(h, i, m)`. If `filter_bytes[bit // 8] & (1 << (bit % 8)) == 0`, return `False`.
5. Return `True`.
<!-- /lang -->
<!-- lang: cpp -->
### `TODO(4.1)` — `Finish`

In `src/bloom/bloom.cc`. `nBits` (at least 64) is computed for you.

1. `nBytes = (nBits + 7) / 8` and `m = static_cast<uint32_t>(nBytes * 8)`.
2. `k = NumProbes(bits_per_key_)`.
3. `filter` is `nBytes + 1` bytes; `filter[nBytes] = static_cast<uint8_t>(k)`. Storing k in the filter lets a reader decode a filter written with different settings.
4. For every `h` in `hashes_` and every `i` in `[0, k)`: `bit = Probe(h, static_cast<uint32_t>(i), m)`, then `filter[bit/8] |= 1 << (bit % 8)`.

### `TODO(4.2)` — `MayContain`

1. If `filter.size() < 2`, return true. A filter you cannot read must never hide a key.
2. `k = filter.back()`. If `k < 1` or `k > kMaxProbes`, return true.
3. `m = static_cast<uint32_t>((filter.size() - 1) * 8)` and `h = Hash(key)`.
4. For each `i` in `[0, k)`: `bit = Probe(h, static_cast<uint32_t>(i), m)`. If `(filter[bit/8] & (1 << (bit % 8))) == 0`, return false.
5. Return true.
<!-- /lang -->

## Merging and range scans
<!-- mode: read-and-implement tasks:4.3,4.4 -->

### A k-way merge with a heap

Every source, the memtable and each table, already walks in key order. Merging them is the merge step of merge sort, with `k` inputs instead of two. A **min-heap** holds the current entry of each source that still has one. The entry to return next is always on top.

![K-way merge: heap picks newest source for equal keys, then advances all ties](/lsm-tree/read-path/merge.jpg)

Children are passed **newest first**. The memtable is child 0, then the tables in the order `Get` already uses. Each heap item remembers that position as its **rank**. Lower rank is newer.

Compare keys first. The smaller key belongs on top. When the keys are equal, the lower rank belongs on top, so the newest write hides the older ones. Moving on has to advance **every** source still sitting on that key, not only the winner. Otherwise the older copy becomes the next answer and a deleted key comes back.

Take the story the REPL at the end of this chapter runs, frozen after the flush of `order:1 = pending` and `order:2 = pending`, with the memtable holding the later writes:

| Source | rank | Current keys |
| --- | --- | --- |
| memtable | 0 | `order:1 = paid`, `order:2` tombstone, `order:3 = new` |
| table `000001` | 1 | `order:1 = pending`, `order:2 = pending` |

The heap's top is `order:1` from rank 0 (`paid`), not the flushed `pending`. `Next` copies the key `order:1` first, then advances the memtable **and** the table, because both are on `order:1`. The top is now `order:2` from rank 0, the tombstone. `Next` again advances both sources off `order:2`. What remains is `order:3` from the memtable. The flushed `pending` values never surface.

> [!warn] Copy the key before you advance
> `Key()` points into the iterator's own buffer. After that child moves, the same slice may hold a different key. Copy the current key first, then advance children while they still equal the copy. One test hands out a reused buffer to catch exactly this.

<!-- lang: go -->
### `TODO(4.3)` — `Less` and `Next`

In `internal/iterator/merging.go`. The heap plumbing (`Push`, `Pop`, `Swap`, `rebuild`) is given.

- `Less(i, j)`: `bytes.Compare` the two keys; if they differ, the smaller key is less. If they are equal, `h[i].rank < h[j].rank`.
- `Next`: `key := append([]byte(nil), m.h[0].it.Key()...)`. While the heap is not empty and `bytes.Equal(m.h[0].it.Key(), key)`: advance that child with `Next()`; if it is still `Valid`, `heap.Fix(&m.h, 0)`, otherwise `heap.Pop(&m.h)`.

You will need to import `bytes`.
<!-- /lang -->
<!-- lang: python -->
### `TODO(4.3)` — `__lt__` and `next`

In `lsmkv/iterator/merging.py`. `_rebuild`, `seek`, and the heap itself are given. Python's `heapq` orders items by `_Item.__lt__`, so that method is the comparison.

- `__lt__(self, other)`: compare `self.it.key()` and `other.it.key()`. If they differ, the smaller key is less. If they are equal, `self.rank < other.rank`.
- `next`: `key = bytes(self.h[0].it.key())`. While `self.h` is not empty and `self.h[0].it.key() == key`: call `next()` on that child. If it is still `valid()`, `heapq.heapreplace(self.h, self.h[0])` so the heap reorders around the new key. If it is exhausted, `heapq.heappop(self.h)`.
<!-- /lang -->
<!-- lang: cpp -->
### `TODO(4.3)` — `Less` and `Next`

In `src/iterator/merging.cc`. `rebuild` is given. It builds a heap with comparator `!Less`, so the item `Less` says is smaller sits at `h_.front()`.

- `Less(a, b)`: `a.it->Key().compare(b.it->Key())`. If that is not 0, the smaller key is less. If the keys are equal, `a.rank < b.rank`.
- `Next`: copy `key` from `h_.front().it->Key()` into a `std::string` before anyone moves. While the heap is not empty and the front key still equals that copy: `pop_heap` and `pop_back` with the same `!Less` comparator `rebuild` uses, then `Next()` on that cursor. If it is still `Valid()`, `push_back` and `push_heap` it. If not, leave it off the heap.
<!-- /lang -->

### The merge returns tombstones on purpose

The merging iterator reports a tombstone like any other entry. Compaction in chapter 5 needs to see them. A user-facing scan is where they disappear. If the newest entry for a key is a tombstone, the key is skipped. The older values were already dropped inside `Next`, so they stay hidden.

The range is half-open: `start` inclusive, `end` exclusive. A nil or empty `start` means the first key. A nil or empty `end` means there is no stop.

![Scan emits live values, skips tombstones, stops at the end key](/lsm-tree/read-path/scan.jpg)

<!-- lang: go -->
### `TODO(4.4)` — `Scan`

In `internal/db/scan.go`. The lock and the closed check are given.

1. `children := []iterator.Iterator{d.mem.NewIterator()}`, then each `t.t.NewIterator()` from `d.tables` in order (newest first). Keep the `*sstable.Iterator`s in a second slice so you can check their errors after the walk. A memtable iterator has no `Err`.
2. `m := iterator.NewMerging(children...)`. `m.SeekToFirst()` if `start == nil`, else `m.Seek(start)`.
3. For each entry while `m.Valid()`: if `end != nil` and `bytes.Compare(m.Key(), end) >= 0`, stop. Skip `memtable.KindTombstone`. Call `fn(m.Key(), m.Value())`; stop if it returns false.
4. Return the first non-nil `Err()` from the table iterators.

You will need to import `bytes` and the `iterator`, `memtable`, and `sstable` packages.
<!-- /lang -->
<!-- lang: python -->
### `TODO(4.4)` — `scan`

In `lsmkv/db/scan.py`. `DB.scan` holds `d._mu` and rejects a closed database before it calls you.

1. `children = [d.mem.new_iterator()]`, then each `tb.t.new_iterator()` from `d.tables` in order. Keep the table iterators in a second list. The memtable iterator has no `err`.
2. `m = Merging(*children)`. `m.seek_to_first()` if `start` is `None`, else `m.seek(start)`.
3. While `m.valid()`: if `end` is not `None` and `m.key() >= end`, stop. If `m.kind() is Kind.TOMBSTONE`, `m.next()` and continue. Call `fn(m.key(), m.value() or b"")`; stop if it returns `False`. Otherwise `m.next()`.
4. After the walk, if a table iterator's `err` is set, raise it.

`Merging` comes from `lsmkv.iterator`, `Kind` from `lsmkv.memtable.skiplist`.
<!-- /lang -->
<!-- lang: cpp -->
### `TODO(4.4)` — `Scan`

In `src/db/scan.cc`. You own the whole method, including the lock.

1. `std::lock_guard lock(mu_)`. If `!log_`, throw `ErrClosed`.
2. Build a `std::vector<it::Cursor>`. The first cursor wraps `mem_.NewIterator()`, held in a `shared_ptr` so the lambdas stay valid. Each field of the cursor (`SeekToFirst`, `Seek`, `Valid`, `Next`, `Key`, `Value`, `kind`) forwards to that iterator. Then do the same for every `tables_` entry, newest first, and keep those `sstable::Iterator`s in a second vector for the error check.
3. `it::Merging m(std::move(children))`. `SeekToFirst()` if `start` is empty, else `Seek(start)`.
4. While `m.Valid()`: if `end` is not empty and `m.Key().compare(end) >= 0`, stop. Skip `Kind::kTombstone`. Call `fn(m.Key(), m.Value())`; stop if it returns false. Otherwise `m.Next()`.
5. If any table iterator's `Err()` is non-empty, throw it.
<!-- /lang -->

### Prove it

<!-- lang: go -->
```bash
make test     # every acceptance test
make race     # the same tests with the race detector
go test -v -run FalsePositive ./internal/bloom   # see the measured rates
make run      # REPL with scan
```
<!-- /lang -->
<!-- lang: python -->
```bash
make test
make run
```
<!-- /lang -->
<!-- lang: cpp -->
```bash
make test
make asan
make run
```
<!-- /lang -->

```plaintext
> put order:1 pending
> put order:2 pending
> flush
> put order:1 paid
> del order:2
> put order:3 new
> scan
order:1  "paid"
order:3  "new"
```

(Each write and the flush print `OK`; left out here.) `order:1` comes from the memtable and hides the flushed `pending`. `order:2` has a tombstone in the memtable, so the flushed value stays hidden. A `Get` for a key that was never written should, most of the time, not touch that table's data block: the filter says no.

> [!check] Before you move on
> 1. A Bloom filter never says no to a key it holds. It sometimes says maybe to one it does not, and that only costs a block read.
> 2. A filter that is too short, or whose `k` is out of range, answers yes. A wrong "no" would hide a real key.
> 3. 10 bits per key is about a 1% false-positive rate. The last byte of the filter stores `k`.
> 4. The merge heap orders by key, then by rank. Equal keys are consumed together, newest first, and the key is copied before anyone advances.
> 5. Tombstones flow through the merge and are hidden at the edge, in `Scan` and `Get`.

Filters make "not found" cheap, but tables still pile up. Every overwrite and every delete leaves the old version on disk forever, and a scan still merges every table. Chapter 5 adds **compaction**: merge tables into one, keep only the newest version of each key, and drop tombstones that have nothing left to hide.
