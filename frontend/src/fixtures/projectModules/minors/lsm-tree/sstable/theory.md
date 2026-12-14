## SSTables
<!-- mode: read-only -->

Chapter 2 made writes durable, at a price: the log only grows, every key lives in RAM forever, and startup replays the entire history. A log is a tape. The only way to answer `Get` from it is to play it from the start. This chapter turns a full memtable into a file you can search: an **SSTable** (sorted string table). One file, keys in order, never modified again. Once that file is safely on disk, the log starts over, because the table now holds everything the log did.

![LSM path chapter 3: SSTables highlighted after WAL and Memtable](/lsm-tree/sstable/you-are-here.jpg)

> [!scope] This chapter's job
> Write and read SSTables, and flush the memtable into them. Lookups check tables newest first with a simple loop (given). Chapter 4 makes that fast with Bloom filters, and chapter 5 merges the tables that pile up.

### What we are building

By the end of this chapter a full memtable can leave RAM and still be found again. You will have:

- a writer that accepts keys in order and cuts them into ~4 KiB blocks
- a file whose last 40 bytes say where the index is
- a reader that answers `Get` by loading **one** block
- a flush that makes the file durable **before** the log is thrown away

No Bloom filter yet, and no merging. A missing key still has to be checked in every table. That is chapter 4.

### Why a new file, not a longer log

The log already has every write. Keeping it and scanning it on each `Get` works, and gets worse forever. The other familiar shapes each miss one thing the engine needs.

| Shape | Lookup | Ordered walk | What it costs |
| --- | --- | --- | --- |
| Append-only log (chapter 2) | Replay from the start | Replay from the start | Startup and `Get` grow with history |
| Hash file | One seek | No | Updates in place, no range scan |
| B-tree page | One path | Neighbouring pages | Random writes — the other minor |
| **SSTable** | Binary search, then one block | The file is already sorted | Many files until compaction (chapter 5) |

The memtable iterator from chapter 1 already walks keys in order. Writing that walk straight to disk is free sorting: the file comes out sorted because the input was.

### Sorted, immutable, self-describing

**Sorted.** Keys increase from the start of the file to the end. That is what makes a binary search honest. An out-of-order key would put a block's "last key" in the wrong place, and every later lookup could open the wrong block. The writer rejects a key that is not strictly greater than the one before it.

**Immutable.** Once the file is closed, nothing in it changes. A newer `Put` or `Delete` goes into a newer file. Readers never take a lock against a writer, because there is no writer. The same file can be cached, copied, and backed up without wondering whether it is half-updated.

**Self-describing.** The file carries its own map. A reader does not need a sidecar index or a config that says "blocks start at byte 4096". Open the file, read the end, and you know where everything is.

### The layout

![SSTable file: data blocks, filter block, index block, footer; Open starts at the footer](/lsm-tree/sstable/layout.jpg)

A reader starts at the **end**. The footer is always 40 bytes, so it is always the last 40 bytes, no matter how big the file grew. It points at the index. The index points at the data blocks.

That order is forced by how the file is written. You cannot record "the index starts at byte N" until the data blocks have been written and N is known. So the map goes last. If the index were at the front, the writer would have to leave a hole and patch it, and a crash in the middle of that patch would leave a lie at the place every reader trusts.

| Piece | Encoding |
| --- | --- |
| entry | `kind u8 · uvarint keyLen · key · uvarint valueLen · value` |
| index entry | `uvarint keyLen · lastKey · uvarint offset · uvarint length` |
| footer | `filterOff u64 · filterLen u64 · indexOff u64 · indexLen u64 · magic u64` |

`format` (given) encodes and decodes all three. Lengths are **uvarints**, the same trick as the WAL: a length under 128 takes one byte, so short keys cost almost nothing. Your job is the structure: which bytes go where, and how a reader uses them.

Picture two blocks:

| Block | Keys inside | Last key the index stores |
| --- | --- | --- |
| 0 | `apple`, `berry`, `date` | `date` |
| 1 | `fig`, `kiwi` | `kiwi` |

The footer says where the index block is. The index says `date` → block 0, `kiwi` → block 1. Nothing else is needed to find a key.

The footer also has a slot for a **filter** block. This chapter writes an empty handle there (offset 0, length 0). Chapter 4 puts a Bloom filter in that slot. Leaving the slot in the footer now means chapter 4 does not have to change the file format.

> [!tip] Tombstones go to disk too
> A flushed tombstone still has to hide older values in older tables. So the table keeps entries of both kinds, exactly like the memtable did. A tombstone's value is empty; the kind byte is what makes it a delete.

## Writing and reading a table
<!-- mode: read-and-implement tasks:3.1,3.2,3.3 -->

### Why blocks

You could write one long run of entries and index every key. The index would be about as big as the data, and a big table's index would not fit in memory. You could also skip the index and scan the file. Then every `Get` reads the whole table.

| Index | A lookup reads | The index itself |
| --- | --- | --- |
| One row per key | The one entry | About as big as the data |
| None — scan the file | The whole file | Nothing |
| **One row per ~4 KiB block** | That one block | About 1% of the data |

Entries are grouped into **blocks** of about 4 KiB (`DefaultBlockSize`). The index holds one row per finished block: the block's **last key**, and a handle (offset and length) saying where the block's bytes are. A 64 MiB table is about 16,000 blocks, so its index is a few hundred KiB and stays in memory. Every lookup then costs **one** block read.

The handle's length is the block, not the trailer after it. `writeBlock` (given) appends a CRC-32C of the block, the same checksum as the WAL, and returns the handle. `readBlock` reads those extra bytes and rejects the block if the checksum does not match. A damaged file returns an error instead of a wrong value.

Now the two-block picture, as a lookup:

- `Get("fig")`. Binary-search the index for the first last-key that is `>= fig`. `date` is too small, `kiwi` is not, so the answer is block 1. Scan that block, find `fig`, return `Found`. Block 0 is never read.
- `Get("cocoa")`. The first last-key `>= cocoa` is `date`, so block 0. Scan it: `berry` is before, `date` is already past. Return `Missing`. Block 1 is never read.
- `Get("mango")`. `kiwi` is the last last-key, and `mango` is past it. No block can hold the key. Return `Missing` **without a disk read**.

That search is only right because last-keys increase, and because every key in a block is `<=` that block's last key. Both come from writing keys in order and cutting blocks as you go.

> [!idea] Real engines go further
> LevelDB and RocksDB compress each block, store keys with shared-prefix encoding, and binary-search inside a block with restart points. Same structure, fewer bytes. This chapter keeps blocks uncompressed and scans the entries inside the one block it opened.

<!-- lang: go -->
### `TODO(3.1)` — `add` and `flushBlock`

In `internal/sstable/build.go`. The public `Add` and `Finish` in `writer.go` are given and call your functions; chapter 4 hooks the Bloom filter into them without touching this file.

- `add(kind, key, value)`: if this is not the first entry and `key <= w.lastKey`, return `ErrOutOfOrder`. Append the entry to `w.block` with `appendEntry`. Copy the key into `w.lastKey` (`append(w.lastKey[:0], key...)`; the caller may reuse its slice). Count it in `w.entries`. When `len(w.block) >= w.opts.BlockSize`, call `flushBlock`.
- `flushBlock`: return early for an empty block. Otherwise `h, err := w.writeBlock(w.block)` (given: writes the block and its CRC trailer, returns where it went), then `w.index = appendIndexEntry(w.index, w.lastKey, h)`, then `w.block = w.block[:0]`.

### `TODO(3.2)` — `finish`

The given `Finish` has already written the last, partly filled block (with your `flushBlock`) and the filter block. It passes the filter's handle in; this chapter that is the zero `handle{}`, meaning "no filter".

1. `index, err := w.writeBlock(w.index)`.
2. Write `encodeFooter(filter, index)` to `w.out`.
3. `w.out.Flush()`, `w.f.Sync()`, `w.f.Close()`. A table is only usable once all of it is on disk.

You will need to import `bytes` for `add`.
<!-- /lang -->
<!-- lang: python -->
### `TODO(3.1)` — `add` and `flush_block`

In `lsmkv/sstable/build.py`. The public `Add` and `Finish` on `Writer` are given and call these functions. Chapter 4 hooks the Bloom filter in without changing this file.

- `add`: if `w.entries > 0` and `key <= bytes(w.last_key)`, raise `OutOfOrderError`. `append_entry(w.block, kind, key, value)`. Copy the key with `w.last_key[:] = key` (the caller may reuse its buffer). `w.entries += 1`. When `len(w.block) >= w.opts.block_size`, call `flush_block`.
- `flush_block`: return if `w.block` is empty. Otherwise `h = w.write_block(bytes(w.block))`, then `append_index_entry(w.index, bytes(w.last_key), h)`, then `del w.block[:]`.

### `TODO(3.2)` — `finish`

The given `Finish` has already flushed the last partial block and written the filter block. `filter_h` is an empty `Handle` this chapter.

1. `index_h = w.write_block(bytes(w.index))`.
2. `w.f.write(encode_footer(filter_h, index_h))`.
3. `w.f.flush()`, `os.fsync(w.f.fileno())`, `w.f.close()`. The writer is buffered, so flush before fsync, or the footer can sit in the buffer while you sync an older version of the file.
<!-- /lang -->
<!-- lang: cpp -->
### `TODO(3.1)` — `add` and `flushBlock`

In `src/sstable/build.cc`. The public `Add` and `Finish` on `Writer` are given and call these methods. Chapter 4 hooks the Bloom filter in without changing this file.

- `add`: if `entries_ > 0` and `key` is not strictly greater than `last_key_`, throw `OutOfOrderError`. `AppendEntry(&block_, kind, key, value)`, copy the key into `last_key_`, and increment `entries_`. When `block_.size()` reaches `opts_.block_size`, call `flushBlock`.
- `flushBlock`: return if `block_` is empty. Otherwise `Handle h = WriteBlock(block_)`, then `AppendIndexEntry(&index_, last_key_, h)`, then `block_.clear()`.

### `TODO(3.2)` — `finish`

The given `Finish` has already flushed the last partial block and written the filter block. `filter` is an empty handle this chapter.

1. `Handle index = WriteBlock(index_)`.
2. `EncodeFooter(filter, index)` and `fwrite` it to `f_`.
3. `fflush`, `fsync(fileno(f_))`, `fclose`. Set `f_ = nullptr` after close. A reader must not see a partial table after a crash.
<!-- /lang -->

### Open once, look up many times

Opening a table reads two things and keeps them in memory: the footer and the index. Data blocks stay on disk until a lookup asks for one.

`Get` binary-searches the index for the first entry whose last key is `>=` the target. That is the only block that can hold the key: every earlier block ends before the target, and the next block starts after this one. Then it scans that block and returns one of the three answers from chapter 1:

| What the scan sees | Result |
| --- | --- |
| An entry with this key and a value | `Found` |
| An entry with this key and a tombstone | `Deleted` |
| An entry whose key is already past the target, or the block ends | `Missing` |

`Found` and `Deleted` both mean "stop, do not look in older tables". Only `Missing` means "this file knows nothing about the key".

<!-- lang: go -->
### `TODO(3.3)` — `open` and `get`

In `internal/sstable/lookup.go`. The public `Open` and `Get` in `reader.go` are given and call these two. The size check at the top of `open` is given.

- `open`: read the footer with `f.ReadAt(footer, t.size-footerSize)`, then `decodeFooter` (it checks the magic number). `t.readBlock(indexHandle)` reads the index and checks its CRC; `decodeIndex` turns it into `t.index`. Return `t` and the filter handle from the footer: `Open` hands it to the filter loader, which does nothing until chapter 4.
- `get`: `i := sort.Search(len(t.index), func(i int) bool { return bytes.Compare(t.index[i].lastKey, key) >= 0 })`. If `i == len(t.index)`, the key is past every block: return `Missing` and do not read. Otherwise `t.readBlock(t.index[i].h)`, `decodeBlock`, and scan. Equal key with a tombstone is `Deleted`; equal key otherwise is `Found`; a key past the target, or the end of the block, is `Missing`. Return the error from `readBlock` or `decodeBlock` if they fail.

You will need to import `bytes` and `sort`. The iterator in `iterator.go` uses the same index search, if you want a reference.
<!-- /lang -->
<!-- lang: python -->
### `TODO(3.3)` — `open_table` and `get`

In `lsmkv/sstable/lookup.py`. The public `open_table(path)` in `reader.py` is given: it opens the file and calls you, then hands the filter handle to `load_filter`, which does nothing until chapter 4.

- `open_table(f)`: `os.fstat` the file. If `st.st_size < FOOTER_SIZE`, raise `CorruptError`. Build a `Table`, set `t.f` and `t.size`, seek to `t.size - FOOTER_SIZE`, and read `FOOTER_SIZE` bytes. `decode_footer` checks the magic and returns the filter handle and the index handle. `t.read_block` checks the CRC; `decode_index` fills `t.index`. Return `(t, filt)`.
- `get`: `bisect.bisect_left` on the index last-keys finds the first entry with `last_key >= key`. If that index is past the end, return `(None, Result.MISSING)` and do not read. Otherwise `decode_block(t.read_block(...))` and scan. A matching tombstone is `Result.DELETED`, a matching value is `Result.FOUND`, and a key past the target or the end of the block is `Result.MISSING`.
<!-- /lang -->
<!-- lang: cpp -->
### `TODO(3.3)` — `OpenFile` and `get`

In `src/sstable/lookup.cc`. The public `Open` is given and calls `OpenFile`, then loads the filter, which does nothing until chapter 4.

- `OpenFile`: seek to the end and read the size. If it is smaller than `kFooterSize`, throw `CorruptError`. Read the last `kFooterSize` bytes and `DecodeFooter` into a filter handle and an index handle (it checks the magic). `ReadBlock` checks the CRC; `DecodeIndex` fills `index_`. Write the filter handle to `*filter_out` and return the table.
- `get`: `std::lower_bound` on `index_` for the first entry whose `last_key` is `>= key`. If there is none, return `Result::kMissing` and do not read. Otherwise `DecodeBlock(ReadBlock(...))` and scan. A matching tombstone is `kDeleted`, a matching value is `kFound` (and writes `*value`), and a key past the target or the end of the block is `kMissing`.
<!-- /lang -->

## Flushing the memtable
<!-- mode: read-and-implement tasks:3.4 -->

### The order of operations is the whole design

A flush moves data from the log and the memtable into a table. This is the same kind of rule as chapter 2's "log first, then apply". At every moment, a crash must leave each acknowledged write in at least one durable place.

![Flush steps: write temp, rename live, open table, reset WAL, empty memtable](/lsm-tree/sstable/flush.jpg)

| Crash after step | On restart |
| --- | --- |
| 1 | A `.tmp` file (deleted by `Open`) and the full log. Replay rebuilds the memtable. Nothing lost. |
| 2 or 3 | The table **and** the full log. Replay puts the same writes back in the memtable. Duplicated, not lost. |
| 4 | The table and an empty log. The new memtable is empty. Nothing lost. |

The table is written under a temporary name and renamed into place. `rename` is atomic: a restarted engine sees either no `000001.sst` or the whole one, never a half-written file it might trust. The rename is a change to the directory, so the directory has to be fsynced too, or a power cut can forget the new name.

Swap the rename and the log reset and there is a window where the data is in neither place. The log is not edited in the middle. It is replaced: close the old file, create a fresh empty `wal.log`. Everything the old log held is in the table now, so it does not need to be replayed.

> [!tip] Why the memtable is emptied last
> Until the new log exists, a crash still replays the old one. An empty memtable with the old log still on disk would rebuild the same keys on startup, which is fine. An empty log with the table not yet renamed would rebuild nothing. So the log is reset only after the rename, and the in-memory memtable is replaced only after that.

### Newest first

Table numbers only grow (`next_file` starts at 1 and steps up on every flush), so a higher number means newer data. A lookup checks the memtable, then tables from newest to oldest, and stops at the first one that is not `Missing`. That loop is given in `DB.Get`. Chapter 4 is about making it cheap; the order is already the correctness rule. A tombstone in table 2 hides a value in table 1 only because table 2 is checked first.

<!-- lang: go -->
### `TODO(3.4)` — `flush`

In `internal/db/flush.go`. The table number and paths are given. Follow the five steps:

1. `w, err := sstable.Create(tmp, d.writerOptions())`. Walk `d.mem.NewIterator()` from `SeekToFirst` and `w.Add(it.Kind(), it.Key(), it.Value())` every entry; on error, `w.Abort()` and return.
2. `w.Finish()`, `os.Rename(tmp, path)`, `syncDir(d.dir)`.
3. `t, err := sstable.Open(path)`, then `d.addTable(table{num: num, t: t})`, which puts it first in the table list. If `addTable` fails, close `t` and return the error.
4. `d.log.Close()`, then `d.log, err = wal.Create(filepath.Join(d.dir, walName), d.opts.Sync)`. If either fails, set `d.log = nil` so the DB refuses further writes.
5. `d.mem = memtable.New()`.

You will need to import `os`, `path/filepath`, and the `memtable`, `sstable`, and `wal` packages. `d.writerOptions()` and `d.addTable` are given in `db.go`; later chapters change them without changing your `flush`.
<!-- /lang -->
<!-- lang: python -->
### `TODO(3.4)` — `flush`

In `lsmkv/db/flush.py`. The empty-memtable return, the table number, and `path` / `tmp` are given. The caller holds `d._mu`.

1. `w = create(tmp, d.writer_options())`. Walk `d.mem.new_iterator()` from `seek_to_first` while `valid()`, and `w.Add(it.kind(), it.key(), it.value())` each entry, then `it.next()`. On any error, `w.abort()` and re-raise.
2. `w.Finish()`, then `os.rename(tmp, path)`. If the rename fails, remove `tmp` and re-raise. Then `sync_dir(d.dir)`.
3. `t = open_table(path)`, then `d.add_table(TableRef(num=num, t=t))`, which inserts it at the front of the table list. If `add_table` fails, `t.close()` and re-raise.
4. `d.log.close()`, then `d.log = wal_create(os.path.join(d.dir, "wal.log"), d.opts.sync)`.
5. `d.mem = Memtable()`.

`create` and `open_table` come from `lsmkv.sstable`, `wal_create` from `lsmkv.wal`, `Memtable` from `lsmkv.memtable`. `TMP_EXT`, `TableRef`, `sync_dir`, and `table_path` live in `.db`.
<!-- /lang -->
<!-- lang: cpp -->
### `TODO(3.4)` — `flush`

In `src/db/flush.cc`. The empty-memtable return, the table number, and `path` / `tmp` are given.

1. `auto w = sstable::Create(tmp, writerOptions())`. Walk `mem_.NewIterator()` from `SeekToFirst` while `Valid()`, and `w->Add(it.kind(), it.Key(), it.Value())`, then `it.Next()`. On any exception, `w->Abort()` and rethrow.
2. `w->Finish()`, then `rename(tmp, path)`. If rename fails, `remove` the temp file and throw. Then `SyncDir(dir_)`.
3. `auto t = sstable::Open(path)`, then `addTable` with that number and the opened table (it is inserted at the front). If `addTable` throws, close the table and rethrow.
4. `log_->Close()`, then `log_.reset(wal::Create(dir_ + "/" + kWalName, opts_.sync))`.
5. Replace `mem_` with a fresh `Memtable`. It holds a mutex, so it cannot be assigned: call the destructor, then placement-new a new one in the same storage (`mem_.~Memtable(); new (&mem_) Memtable();`).
<!-- /lang -->

### Prove it

<!-- lang: go -->
```bash
make test     # every acceptance test
make race     # the same tests with the race detector
make run      # REPL: put, get, del, flush, stats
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
> put order:1 paid
OK
> del order:2
OK
> flush
OK
> stats
memtable entries=0 bytes=0  wal bytes=0  tables=1
> get order:1
"paid"
```

Look in `data/`: one `000001.sst` and an empty `wal.log`. Run `xxd data/000001.sst | tail -3` and find the magic number `7473 7376 6b6d 736c` ("lsmkvsst" read backwards, because it is little-endian) at the very end.

> [!check] Before you move on
> 1. An SSTable is sorted and immutable. A key that is not strictly greater than the previous one is rejected, because the index search depends on that order.
> 2. The footer is fixed-size and last, so a reader can always find the index without scanning the file.
> 3. The index stores one last-key per block. A lookup reads that one block, or no block at all when the key is past the end.
> 4. A scan of the block returns `Found`, `Deleted`, or `Missing`. Only `Missing` means older tables are still worth checking.
> 5. Flush makes the table durable, and fsyncs the directory, before the log is replaced.

Every flush adds a table. After a thousand flushes, looking up a key that does not exist reads a block from **every** table that might hold it. And `scan` is gone from the REPL, because a range has to be stitched together from the memtable and many tables. Chapter 4 fixes both: a Bloom filter can say "definitely not in this file" before any block is read, and a merging iterator walks every source in order.
