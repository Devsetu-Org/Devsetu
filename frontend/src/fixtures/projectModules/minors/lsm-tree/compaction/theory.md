## Why compaction
<!-- mode: read-only -->

Every piece of the LSM tree works: writes are logged and buffered, flushes produce sorted tables, Bloom filters skip tables, and scans merge everything. One problem is left. Nothing ever goes away. Each flush adds a file, and the old value of a key stays in the older file forever. This chapter merges tables into one, drops overwritten values and spent tombstones, and records which files are still live in a **manifest**.

![Many SSTables merge into one output table — chapter 5](/lsm-tree/compaction/you-are-here.jpg)

> [!scope] This chapter's job
> Merge tables into one, dropping dead data, and swap them safely. This is the last chapter of the minor.

### What we are building

By the end of this chapter a pile of tables can shrink without losing a key or resurrecting a deleted one. You will have:

- a merge that writes one entry per key, the newest, and drops a tombstone only when nothing older can hold that key
- a manifest that names the live tables, replaced by the same atomic rename as a flush
- a swap that puts the output where the inputs were, not at the front of the list

The policy is the simple one. When the table count hits a trigger (default 4), merge **all** of them into one. There are no levels and no background thread. `Compact` in the REPL runs the same merge on demand.

### Three costs that only grow

Write the same 300 keys ten times and flush after each round. The store now holds ten tables and 3,000 entries, and only 300 of them matter.

| Cost | Without compaction |
| --- | --- |
| **Space** | Every overwritten value and every tombstone stays on disk forever. |
| **Reads** | A lookup can check every table; a scan merges every table. Filters help point lookups, not scans. |
| **Startup** | Every table must be opened and its index and filter loaded. |

Compaction reads several tables, merges them with the same newest-wins rule as chapter 4's heap, writes one new table, and deletes the inputs. The merge you wrote for scans is the merge this chapter writes to disk.

### The amplification triangle

| Amplification | Meaning | Compaction's effect |
| --- | --- | --- |
| **Write** | bytes written to disk / bytes the user wrote | goes **up**: data is rewritten each time it is compacted |
| **Read** | disk reads per lookup | goes **down**: fewer tables to check |
| **Space** | bytes on disk / bytes of live data | goes **down**: dead versions are dropped |

No setting improves all three. Compacting more often makes reads and space better and writes worse. RocksDB's leveled compaction favors reads and space. Cassandra's size-tiered compaction favors writes. This engine pays the write cost in one place: the whole pile becomes one file.

The REPL's `stats` line is that ratio. Write amplification is `(bytes flushed + bytes compacted) / bytes flushed`. In the run at the end of this chapter, 200 bytes flushed and 85 bytes compacted is `285 / 200 = 1.43`: each byte the user flushed was written about one and a half times, counting the compaction rewrite.

## Merging and the manifest
<!-- mode: read-and-implement tasks:5.1,5.2 -->

### When can a tombstone go?

A tombstone exists to hide older values. The merge already keeps only the newest entry for a key, so a tombstone in the inputs hides every older value **inside those inputs**. It still has a job if some table **older than the inputs** might hold the key. Then the tombstone has to be written into the output, or the next `Get` walks past the output, finds the old value, and brings the deleted key back.

If the inputs include the oldest table, nothing older exists. The tombstone and every value it hid can both be left out of the output.

![Partial merge keeps tombstones; full merge to oldest drops them](/lsm-tree/compaction/tombstone-drop.jpg)

Use the keys from the REPL at the end of this chapter, and add one older table so the rule has somewhere to fail. Newest first:

| Table | Holds |
| --- | --- |
| 3 (newest) | `order:1 = paid`, `order:2` tombstone |
| 2 | `order:1 = pending`, `order:2 = pending` |
| 1 (oldest) | `order:2 = shipped` |

Merge only tables 3 and 2. Table 1 stays. `order:1` in the output is `paid`. `order:2` in the output must stay a tombstone, because table 1 still has `shipped`. Drop that tombstone and `Get("order:2")` misses the output, reads table 1, and returns `shipped`.

Merge all three. The inputs include the oldest table. `order:2`'s tombstone is newer than `shipped`, and nothing is left below the output, so both are dropped. The output holds only `order:1 = paid`.

The caller passes that decision in. `dropTombstones` is true only when the range runs through the end of the newest-first list (`hi == len(tables)`), which is where the oldest table sits. `Merge` does not call `Finish`. The caller does, after checking the input iterators for read errors, so a torn block is not sealed into a table that looks complete.

> [!warn] Drop a tombstone too early and deleted data comes back
> If a merge dropped the tombstone while an older table still held the key, the next `Get` would miss the output, reach the old table, and return the deleted value. This is the classic LSM bug ("zombie" data), and it has shipped in real databases. Cassandra's `gc_grace_seconds` exists because the same rule has to hold across replicas, not only across files on one node.

<!-- lang: go -->
### `TODO(5.1)` — `Merge`

In `internal/compaction/compaction.go`:

1. `m := iterator.NewMerging(inputs...)`. The merging iterator already returns one entry per key, the newest. Inputs are newest first, same as chapter 4.
2. Walk it from `SeekToFirst`. If the entry is `memtable.KindTombstone` and `dropTombstones` is set, count it in `st.DroppedTombstones` and `continue`. The loop's `Next` still runs, so the walk moves on.
3. Otherwise `w.Add(m.Kind(), m.Key(), m.Value())`. On error, return `st` and the error. On success, `st.Written++`.
4. Return `st, nil`. Do not call `w.Finish`.

You will need to import the `memtable` package for `KindTombstone`.
<!-- /lang -->
<!-- lang: python -->
### `TODO(5.1)` — `Merge`

In `lsmkv/compaction/compaction.py`. Inputs are newest first.

1. `m = Merging(*inputs)` and `m.seek_to_first()`.
2. While `m.valid()`: if `m.kind() is Kind.TOMBSTONE` and `drop_tombstones`, increment `st.dropped_tombstones`, call `m.next()`, and `continue`. This loop does not advance for you. Skipping the `next` here spins forever.
3. Otherwise `w.Add(m.kind(), m.key(), m.value())`, increment `st.written`, then `m.next()`.
4. Return `st`. Do not call `Finish`.

`Merging` comes from `lsmkv.iterator`, `Kind` from `lsmkv.memtable.skiplist`.
<!-- /lang -->
<!-- lang: cpp -->
### `TODO(5.1)` — `Merge`

In `src/compaction/compaction.cc`. Inputs are newest first. Take the vector by value; `Merging` takes ownership of the cursors.

1. `it::Merging m(std::move(inputs))`.
2. `for (m.SeekToFirst(); m.Valid(); m.Next())`. If `m.kind() == Kind::kTombstone` and `drop_tombstones`, increment `st.dropped_tombstones` and `continue`. The `for` still calls `Next`.
3. Otherwise `w->Add(m.kind(), m.Key(), m.Value())` and increment `st.written`.
4. Return `st`. Do not call `Finish`.
<!-- /lang -->

### Which files are live?

Until now, `Open` treated every `NNNNNN.sst` in the directory as live, and a higher file number meant newer data. Compaction breaks both.

A compaction writes the output **before** it deletes the inputs. Crash in the middle and the directory holds the new file and the old ones together. If startup opened every `.sst`, it would serve the same key from both. Worse, a crash can delete the file that held a tombstone and leave the file that held the old value. File numbers do not save you either: the output gets the next number, higher than everything, but the keys inside it are only as new as the inputs. A table that was not in the merge can be newer and have a lower number.

The fix is a **manifest**: a small text file that names the live tables, in newest-first order. A `.sst` that is not named is garbage. `Open` (given) opens only the manifest's tables and deletes every other table and temp file.

```text
lsmkv-manifest v1
next 6
table 5
table 4
table 1
```

`next` is the number the next flush or compaction will take. Each `table` line is a live file, newest data first. Here table 5 sits ahead of table 4, and table 1 is still behind them even though 5 is a compaction output, not the newest flush. The order of the lines is the order `Get` walks. The numbers are only names.

`encode` (given) writes that text. Your job is to put it on disk so a crash leaves either the old manifest or the new one, never a half-written one. Same recipe as the SSTable flush: write a temp file, fsync it, rename it over `MANIFEST`, fsync the directory. The rename is the commit.

![MANIFEST names live tables; atomic tmp → rename → fsync dir](/lsm-tree/compaction/manifest.jpg)

Flushes call `Save` now too. Your chapter 3 flush is unchanged. It still hands each new table to `addTable`, and the given `addTable` saves the manifest before the new table is visible in the list. A flush that crashes before that save leaves an orphan `.sst`, which the next `Open` deletes, and the log still has the writes.

> [!idea] Real manifests are logs
> LevelDB and RocksDB append version edits to a manifest log instead of rewriting the file, for the same reason the WAL is a log: appends are cheap and a torn tail is easy to cut. Rewriting a few lines is fine at this scale. The atomic rename gives you the same crash rule either way: the manifest the engine opens is entirely old or entirely new.

<!-- lang: go -->
### `TODO(5.2)` — `Save`

In `internal/manifest/manifest.go`. `encode(s)` (given) produces the text. `tmp` is `MANIFEST.tmp` in `dir`.

1. `os.OpenFile(tmp, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0o644)`.
2. Write `encode(s)`, then `f.Sync()`, then `f.Close()`. Close the file on every error path, or the next `Save` cannot replace a file you still have open.
3. `os.Rename(tmp, filepath.Join(dir, FileName))`.
4. `syncDir(dir)` (given), so the rename itself survives a power cut.
<!-- /lang -->
<!-- lang: python -->
### `TODO(5.2)` — `save`

In `lsmkv/manifest/manifest.py`. `encode(s)` (given) produces the text. `tmp` is `MANIFEST.tmp` in `directory`.

1. `open(tmp, "wb")`. A `with` block closes the file on success and on error.
2. `write(encode(s))`, then `flush()` and `os.fsync(f.fileno())` before the block ends. The file object is buffered; fsync without flush can persist an older version.
3. `os.rename(tmp, os.path.join(directory, FILE_NAME))`.
4. Open `directory` read-only, `os.fsync` that descriptor, and close it. That is the directory fsync. There is no `sync_dir` helper in this file.
<!-- /lang -->
<!-- lang: cpp -->
### `TODO(5.2)` — `Save`

In `src/manifest/manifest.cc`. `Encode(s)` (given) produces the text. The temp path is `dir + "/" + kFileName + ".tmp"`.

1. `fopen` the temp path with `"wb"`.
2. `fwrite` the encoded bytes, `fflush`, `fsync(fileno(...))`, `fclose`.
3. `rename` the temp path over `dir + "/" + kFileName`.
4. `fopen` the directory itself, `fsync` it, and `fclose`. That is the directory fsync, same idea as `SyncDir` on a flush.
<!-- /lang -->

## Swapping tables safely
<!-- mode: read-and-implement tasks:5.3 -->

### The commit point

A compaction is a sequence of steps, and exactly one of them makes it real: saving the manifest. Until that rename lands, startup still believes the old list. After it, startup believes the new list and treats the inputs as garbage.

![Compaction steps; saving the manifest is the commit point](/lsm-tree/compaction/commit.jpg)

| Crash after step | On restart |
| --- | --- |
| 1. Output written to a temp name | `.tmp` deleted. Old manifest, old tables. As if nothing happened. |
| 2. Temp renamed to `NNNNNN.sst` | The output is not in the manifest, so `Open` deletes it. As if nothing happened. |
| 3. Manifest saved | The new list is live. Inputs are not named, so `Open` deletes them. Compaction complete. |
| 4. Inputs deleted | Same as 3. Deleting them early is an optimization, not the commit. |

That is why the inputs are removed only after `Save` returns. Remove them first and a crash loses the only copy of a key the manifest still names.

### The output keeps its place

The output replaces its inputs **at their position** in the newest-first list. It does not go at the front.

Tables `[4, 3, 2, 1]`, newest first. Compact the middle two, indexes `[1, 3)`. The output holds what tables 3 and 2 held, which is older than table 4 and newer than table 1. The new list is `[4, output, 1]`.

Put the output first and its older `order:1` would be checked before table 4's newer `order:1`. The stale value would win. File number cannot express this: the output's number is the highest in the directory, and it is not the newest data.

Build that list in a **new** slice. In Go, `append` onto `d.tables[:lo]` writes into the same backing array the inputs still occupy, so you would overwrite a table you have not finished reading. Copy the prefix into a fresh slice, then the output, then the suffix.

<!-- lang: go -->
### `TODO(5.3)` — `compactRange`

In `internal/db/compact.go`. `inputs := d.tables[lo:hi]`, the new table number, `path`, and `tmp` are given. The caller holds `d.mu`.

1. Make a `*sstable.Iterator` per input (`in.t.NewIterator()`). Keep them in a slice for the error check, and pass the same iterators as `[]iterator.Iterator`. `w, err := sstable.Create(tmp, d.writerOptions())`. `compaction.Merge(children, w, hi == len(d.tables))`. If `Merge` fails, or any input iterator's `Err()` is non-nil, `w.Abort()` and return.
2. `w.Finish()`. If it fails, `os.Remove(tmp)` and return. Then `os.Rename(tmp, path)` (remove `tmp` if the rename fails), `syncDir(d.dir)`, and `t, err := sstable.Open(path)`. The output is `table{num: num, t: t, size: fileSize(path)}`.
3. `tables := append(append(append([]table{}, d.tables[:lo]...), out), d.tables[hi:]...)`. The leading `[]table{}` forces a new backing array. `d.saveManifest(tables)`. On error, `t.Close()` and return. The inputs are still the live list.
4. `old := append([]table(nil), inputs...)`, then `d.tables = tables`. `inputs` is a slice of the old list; the copy keeps the tables you are about to close even if that list is reused. Close each one and `os.Remove(tablePath(d.dir, in.num))`. Then `d.compactions++` and `d.compactedBytes += out.size`.

You will need to import `os` and the `compaction`, `iterator`, and `sstable` packages. `Compact` and the automatic trigger in `write` both call `compactRange(0, len(d.tables))`. One test calls a partial range to check that tombstones survive.
<!-- /lang -->
<!-- lang: python -->
### `TODO(5.3)` — `compact_range`

In `lsmkv/db/compact.py`. Nothing above the function body is given. The caller holds `d._mu`.

1. `inputs = d.tables[lo:hi]`. Take `num = d.next_file`, then `d.next_file += 1`. `path = table_path(d.dir, num)` and `tmp = path + TMP_EXT`.
2. For each input, `it = inp.t.new_iterator()`. Keep one list to pass to `Merge` and one list for the error check. `w = create(tmp, d.writer_options())`. `Merge(children, w, hi == len(d.tables))`. If any iterator's `err` is set, raise it. On any failure, `w.abort()` and re-raise. Then `w.Finish()` inside that same try, so a failed finish aborts the temp file too.
3. `os.rename(tmp, path)`. If the rename fails, remove `tmp` and re-raise. `sync_dir(d.dir)`. `t = open_table(path)`. `out = TableRef(num=num, t=t)`.
4. `tables = d.tables[:lo] + [out] + d.tables[hi:]`. That builds a new list, so `inputs` is still the old tables. `d.save_manifest(tables)`. Then `old = list(inputs)`, `d.tables = tables`, and for each old input `close()` the table and `os.remove` its path.

`Merge` comes from `lsmkv.compaction`. `create` and `open_table` come from `lsmkv.sstable`. `TMP_EXT`, `TableRef`, `sync_dir`, and `table_path` come from `.db`.
<!-- /lang -->
<!-- lang: cpp -->
### `TODO(5.3)` — `compactRange`

In `src/db/compact.cc`. Nothing above the function body is given. The caller holds `mu_`.

1. Copy each input's `num` into a vector first. Moving tables out of `tables_` later drops those numbers, and you still need them to `remove` the files.
2. `num = next_file_++`, `path = TablePath(dir_, num)`, `tmp = path + kTmpExt`. For each input, hold the `sstable::Iterator` in a `shared_ptr` and push a `it::Cursor` of lambdas, the same shape as `Scan`. Newest first, so the order of `tables_[lo, hi)` is the order `Merge` expects.
3. `auto w = sstable::Create(tmp, writerOptions())`. `compaction::Merge(std::move(children), w.get(), hi == static_cast<int>(tables_.size()))`. If any held iterator's `Err()` is set, throw. On any exception, `w->Abort()` and rethrow. Then `w->Finish()` inside the same try.
4. `rename` temp to `path`. On failure, `remove` the temp and throw. `SyncDir(dir_)`. `auto t = sstable::Open(path)`.
5. Build a new `vector<TableRef>`: move `tables_[0, lo)` in, then the output, then move `tables_[hi, end)` in. Separately, move each input's `t` into a vector of tables you will close. Do that before `saveManifest`, while `tables_` still has them.
6. `saveManifest(tables)`, then `tables_ = std::move(tables)`. Close each saved input and `remove(TablePath(dir_, input_nums[i]))`. `++compactions_`.
<!-- /lang -->

### Prove it

<!-- lang: go -->
```bash
make test     # every acceptance test
make race     # the same tests with the race detector
make run      # REPL with compact and write amplification in stats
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
> flush
> stats
memtable entries=0 bytes=0  wal bytes=0
tables=2 bytes=200  comped=0
since open: flushed=200 compacted=0  write amplification=1.00
> compact
OK
> stats
memtable entries=0 bytes=0  wal bytes=0
tables=1 bytes=85  compactions=1
since open: flushed=200 compacted=85  write amplification=1.43
> scan
order:1  "paid"
```

(Each write and flush prints `OK`; left out here.)

Look in `data/`: one table, a `MANIFEST` naming it, and the log. `order:2`'s tombstone and both `pending` values are gone. The merge included the oldest table, so the tombstone had nothing left to hide.

> [!check] You built an LSM storage engine
> 1. Writes go to a log and a skiplist, then flush to sorted, immutable tables.
> 2. Reads go newest first. Bloom filters skip tables, and a heap merges them for scans.
> 3. Compaction rewrites tables to reclaim space and cut read cost, and the stats line is the write amplification that costs.
> 4. A tombstone is dropped only when the inputs include the oldest table. A partial merge writes the tombstone into the output.
> 5. The manifest, swapped by atomic rename, is the list `Get` trusts. The output replaces its inputs in that list. It does not jump to the front, and a file the manifest does not name is deleted on open.

### Where to go from here

The same skeleton runs RocksDB, Cassandra, and ScyllaDB. What they add on top of this: leveled compaction, with a run of tables per level and non-overlapping key ranges inside a level; flush and compaction on background threads; block compression and a block cache; snapshots through sequence numbers; and group commit on the WAL, so one fsync can acknowledge many writers.
