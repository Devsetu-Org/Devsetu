import type { ChapterReading } from './types';
import btreeUpdateInPlaceImg from '../../assets/project-readings/lsm-tree/btree-update-in-place.jpg';
import lsmAppendThenMergeImg from '../../assets/project-readings/lsm-tree/lsm-append-then-merge.jpg';

/** LSM tree minor, chapter 00: what an LSM tree is, where it runs, and the plan. */
export const LSM_TREE_OVERVIEW: ChapterReading = {
  eyebrow: 'LSM storage engine project · Chapter 00',
  title: 'LSM trees: the engine behind write-heavy databases',
  lede:
    'Start here before writing any code. First, how storage engines work and the two designs nearly all of them use. Then the LSM tree in depth: how it is built, where it runs, the problems it causes in production, and what you will build across the five chapters of this minor.',
  showBlogStamp: true,
  sections: [
    {
      id: 'storage-engines',
      title: 'What a storage engine is',
      body: [
        'Every database has two halves. The top half understands queries: it parses SQL, plans joins, runs transactions, and replicates data. The bottom half is the **storage engine**: the part that puts bytes on disk and finds them again.',
        'The interface between the two is surprisingly small. Underneath all the SQL, the engine is asked to **put** a key and value, **get** a key, **delete** a key, and **scan** a range of keys in sorted order. MySQL makes the split visible: the same SQL layer can run on **InnoDB** or on **MyRocks**. MongoDB runs on **WiredTiger**; CockroachDB runs on **Pebble**; etcd, which stores all Kubernetes state, runs on **bbolt**.',
      ],
      subsections: [
        {
          id: 'what-engines-must-do',
          title: 'What every engine has to get right',
          body: [
            '**Durability.** Once a write is acknowledged, a crash or power cut must not lose it.',
            '**Fast lookups.** Find one key among billions without reading everything.',
            '**Order.** Keep keys sorted, so a range scan ("all orders from today") reads neighbouring data instead of the whole store.',
            '**Space.** Reclaim the room taken by deleted and overwritten data.',
          ],
        },
        {
          id: 'the-problem',
          title: 'The constraint they all fight: random writes',
          body: [
            'Disks, both SSDs and spinning drives, handle **sequential** writes far better than **random** ones. A spinning disk pays a physical seek of several milliseconds for every random write. An SSD cannot overwrite a page directly; it erases and rewrites whole blocks, so scattered small writes cause extra internal copying and wear.',
            'The gap is large. A spinning disk manages roughly 100 to 200 random writes a second, but streams well over 100 MB a second when writing sequentially.',
            'So the cheapest possible write is "append to the end of a file". The expensive one is "go find the right spot somewhere on disk and change it".',
          ],
        },
      ],
      callout: {
        kind: 'idea',
        title: 'One question splits the field',
        body: [
          'When a key changes, does the engine **rewrite it where it lives**, or **append the new version somewhere else** and clean up later? Nearly every engine answers one way or the other. Updating in place gives you the **B-tree**; appending and merging gives you the **LSM tree**.',
        ],
      },
    },
    {
      id: 'b-trees',
      title: 'B-trees: update in place',
      body: [
        'A B-tree stores data in fixed-size **pages**, typically 4 to 16 KiB, arranged as a tree. Leaf pages hold the keys and values in sorted order. The pages above them hold only separator keys and pointers that say which child page covers which range. (Most databases use the B+ tree variant described here, and everyone calls it a B-tree.)',
        'Each page holds hundreds of pointers, so the tree is very wide and very shallow: three or four levels cover billions of keys. The top levels stay in memory, so a lookup usually costs one or two disk reads.',
      ],
      figure: {
        image: btreeUpdateInPlaceImg,
        imageAlt:
          'Hand-drawn B-tree: a root with separators g and p pointing to three sorted leaf pages. Get follows one root-to-leaf path. Put changes that same leaf in place.',
        caption: 'One path, one place. A write finds the leaf and changes it.',
        flush: true,
      },
      bullets: [
        '**A write** follows the same path down to the one leaf that owns the key and changes that page (after recording the change in a write-ahead log).',
        '**A full page splits** in two, and the parent gets a new separator key. That is how the tree grows, and why pages sit partly empty afterwards.',
        '**The cost** is that a 100-byte update dirties a whole 8 KiB page, and writes to random keys become random page writes across the disk.',
        '**The reward** is that every key lives in exactly one place, so reads are fast and predictable.',
      ],
      after: [
        'B-trees run **Postgres**, **MySQL**’s InnoDB, **SQLite**, Oracle, SQL Server, MongoDB’s **WiredTiger**, and the embedded stores **LMDB** and **bbolt** (inside etcd). The sister minor builds that design. This one takes the other trade.',
      ],
    },
    {
      id: 'what-is-an-lsm-tree',
      title: 'LSM trees: append, then merge',
      body: [
        'A **log-structured merge tree** never changes data where it lies. Writes collect in a sorted buffer in memory. When the buffer fills, it is written to disk in one sequential pass as a sorted, read-only file. Over time, a background process merges those files together.',
        'That sounds like a small implementation detail. It is actually a different answer to the most basic question a database has to answer: *what happens when I change a key?* The rest of this reading, and the whole minor, follows that answer through.',
      ],
      figure: {
        image: lsmAppendThenMergeImg,
        imageAlt:
          'Hand-drawn LSM tree: put goes into an in-memory memtable, flush writes immutable SSTables newest on top, get checks the memtable then SSTables newest first, and compaction merges files in the background.',
        caption: 'Append to memory, flush sorted files, merge later. First answer on a read wins.',
        flush: true,
      },
      after: [
        '**Where is the tree?** Despite the name, there is no pointer tree to walk. The "tree" is the stack of files: small, recent files on top and larger, older ones below, usually grouped into numbered **levels** (L0, L1, L2, …). Compaction pushes data down through them.',
      ],
      callout: {
        kind: 'idea',
        title: 'The trade an LSM tree makes',
        body: [
          'Writes become cheap and sequential. The price is that one key can exist in several places at once, so **reads have to check more than one place**, and a background process, **compaction**, has to keep merging files so old versions do not pile up forever.',
        ],
      },
    },
    {
      id: 'how-it-works',
      title: 'How the pieces fit together',
      body: [
        'An LSM tree has a write path, a read path, and background work. Each one is walked from the top down.',
      ],
      figure: {
        animation: 'lsm-three-paths',
        imageAlt:
          'Three vertical paths. The write path falls from Put and Delete, through the write-ahead log and the memtable, to a flush. The read path falls from Get through the memtable, the newest SSTable, and older SSTables, and stops at the first answer. Background compaction falls from many small SSTables to fewer, larger files with dead data gone.',
        caption:
          'Each path runs top to bottom. The write ends in a new file, the read stops at the first answer, and compaction shrinks the pile.',
      },
      after: [
        '**Write-ahead log (WAL).** Every write is first appended to a log file, so a crash cannot lose it. On startup the log is replayed.',
        '**Memtable.** The write then goes into a sorted structure in memory. Reads check it first. It is kept sorted so a flush can write it out in key order in one pass, with no sorting step on the way to disk.',
        '**Flush.** A full memtable is written to disk as an **SSTable** (Sorted String Table): key/value pairs in key order, never modified after they are written.',
        '**Read path.** A lookup checks the memtable, then SSTables from newest to oldest. Newer data shadows older data, so the first answer found wins. **Bloom filters** let it skip files that cannot hold the key.',
        '**Compaction.** SSTables are merged into fewer, larger ones, keeping only the newest version of each key and dropping deleted data.',
      ],
      callout: {
        kind: 'tip',
        title: 'Deletes are writes too',
        body: [
          'An LSM tree cannot remove a key from a file it never modifies. So a delete writes a **tombstone**, a marker that says "this key is gone". The tombstone shadows the older value on every read until compaction removes both.',
        ],
      },
    },
    {
      id: 'one-key',
      title: 'One key, start to finish',
      body: [
        'Follow a single key, `user:42`, through every piece. Watch the last column: the key spreads across places, then compaction gathers it up again.',
      ],
      table: {
        headers: ['Step', 'What the engine does', 'Where `user:42` lives now'],
        rows: [
          ['`put(user:42, alice)`', 'Appends to the WAL, inserts into the memtable', 'Memtable: `alice`'],
          ['`put(user:42, bob)`', 'Appends to the WAL; the memtable replaces its entry in memory', 'Memtable: `bob`'],
          ['Memtable fills', 'Flushed to disk as SSTable 1; a fresh, empty memtable takes over', 'SSTable 1: `bob`'],
          ['`delete(user:42)`', 'Appends to the WAL, writes a tombstone into the memtable', 'Memtable: tombstone · SSTable 1: `bob`'],
          ['`get(user:42)`', 'Finds the tombstone in the memtable and stops: not found. SSTable 1 is never read', 'Unchanged'],
          ['Flush, then compaction', 'The tombstone is flushed as SSTable 2. Compaction merges 1 and 2; the tombstone is newer, so both are dropped once no older file can still hold the key', 'Nowhere'],
        ],
      },
      after: [
        'Two overwrites and a delete cost three cheap appends and never touched old data on disk. Compaction paid the bill later, in the background.',
      ],
    },
    {
      id: 'side-by-side',
      title: 'B-tree vs LSM tree, side by side',
      body: [
        'The two designs make opposite trades, which is why both are everywhere.',
      ],
      table: {
        headers: ['', 'B-tree', 'LSM tree'],
        rows: [
          ['**A write**', 'Find the page, change it in place', 'Append to a log, insert into a memory buffer'],
          ['**Disk pattern**', 'Random page writes', 'Large sequential file writes'],
          ['**Where a key lives**', 'Exactly one page', 'Memory plus possibly several files'],
          ['**Point lookup**', 'One root-to-leaf path', 'Check memory, then files newest first; filters skip most files'],
          ['**Range scan**', 'Walk neighbouring leaf pages', 'Merge sorted streams from every file'],
          ['**Delete**', 'Remove the key from its page', 'Write a tombstone that hides older versions'],
          ['**Background work**', 'Little', 'Compaction, all the time'],
          ['**Space**', 'Half-empty pages after splits', 'Old versions until compaction; compresses well'],
          ['**Weak spot**', 'Heavy random writes', 'Read latency and compaction spikes'],
        ],
      },
      after: [
        'Engineers describe the trade with three kinds of **amplification**: extra bytes written to disk per byte the application writes (**write**), extra places checked per lookup (**read**), and extra disk used per byte of live data (**space**). B-trees keep read amplification low and pay in write amplification. LSM trees do the reverse, and tune the balance through compaction. No design is best at all three at once.',
      ],
      tableAfter: {
        headers: ['LSM trees shine at', 'B-trees are usually better at'],
        rows: [
          ['Write-heavy workloads: logs, metrics, events, messages', 'Read-heavy workloads with many point lookups'],
          ['Ingesting data faster than random I/O allows', 'Predictable read latency on every query'],
          ['Compact storage, since files are rewritten and compressed', 'Frequent in-place updates of the same rows'],
        ],
      },
      callout: {
        kind: 'tip',
        title: 'The workload decides',
        body: [
          'Because MySQL can run either engine under the same SQL, the choice is easy to see in practice: Meta moved much of its MySQL fleet from InnoDB (a B-tree) to MyRocks (an LSM tree), largely to cut storage. The rest of this minor is about the LSM side, built piece by piece.',
        ],
      },
    },
    {
      id: 'where-its-used',
      title: 'Where LSM trees run',
      body: [
        'The idea comes from a 1996 paper by Patrick O’Neil and colleagues. Google’s **Bigtable** paper (2006) made it mainstream and gave us the words *memtable* and *SSTable*. Today it sits underneath many of the systems you will run in production:',
      ],
      table: {
        headers: ['System', 'What it is', 'How the LSM tree shows up'],
        rows: [
          ['**LevelDB**', 'Google’s embedded key/value library', 'The reference LSM implementation. Bitcoin Core keeps its chain state in it.'],
          ['**RocksDB**', 'Meta’s fork of LevelDB', 'Embedded in MyRocks (a MySQL storage engine), Kafka Streams state stores, Apache Flink’s state backend, and TiKV.'],
          ['**Apache Cassandra**', 'Distributed wide-column database', 'Every node writes a commit log, a memtable, and SSTables, and runs compaction.'],
          ['**ScyllaDB**', 'Cassandra-compatible database in C++', 'The same model, rewritten for speed.'],
          ['**HBase**, **Google Bigtable**', 'Wide-column stores on distributed file systems', 'The original memtable + SSTable design.'],
          ['**Pebble**', 'CockroachDB’s storage engine, in Go', 'Replaced RocksDB inside CockroachDB.'],
          ['**Badger**', 'Key/value store in Go, used by Dgraph', 'An LSM tree that keeps large values in a separate log.'],
        ],
      },
      after: [
        'The same "write immutable sorted pieces, merge them later" idea shows up beyond key/value stores too: **Lucene** and **Elasticsearch** merge immutable index segments, and **ClickHouse**’s MergeTree merges sorted data parts in the background.',
      ],
    },
    {
      id: 'why-it-matters',
      title: 'Why this matters if you run these systems',
      body: [
        'You do not have to write a database to need this. Many of the classic operational problems with Cassandra, RocksDB, or Kafka Streams are LSM behaviour showing through:',
      ],
      bullets: [
        '**Compaction falling behind.** Writes create files faster than compaction can merge them, so every read checks more and more files and latency climbs.',
        '**Disk spikes during compaction.** Merging writes the new files before the old ones are deleted. Some compaction strategies need a lot of free disk to finish.',
        '**Tombstone build-up.** Deleting many keys creates many tombstones, and reads that scan across them slow down. Cassandra warns about, and can fail, queries that cross too many.',
        '**Write amplification.** The same data is rewritten several times as it moves through compaction, so disk I/O and SSD wear run far above what the application actually writes.',
      ],
      after: [
        'After this minor these stop being mysterious tuning knobs. You will have written each mechanism that causes them.',
      ],
    },
    {
      id: 'vocabulary',
      title: 'The words you will use',
      body: ['Every chapter uses these terms. Come back here whenever one is fuzzy.'],
      table: {
        headers: ['Term', 'Meaning'],
        rows: [
          ['**Memtable**', 'Sorted in-memory buffer every write lands in first'],
          ['**Write-ahead log (WAL)**', 'Append-only file of every write, replayed after a crash to rebuild the memtable'],
          ['**SSTable**', 'Sorted String Table: an immutable on-disk file of key/value pairs in key order'],
          ['**Flush**', 'Writing a full memtable out as a new SSTable'],
          ['**Tombstone**', 'A marker recording that a key was deleted'],
          ['**Bloom filter**', 'A small summary that can say "this key is definitely not in this file" without reading the file'],
          ['**Compaction**', 'Merging SSTables into new ones, keeping only the newest version of each key'],
          ['**Level**', 'A group of SSTables at the same depth; compaction moves data from one level to the next'],
          ['**Write / read / space amplification**', 'How much extra disk writing, file checking, and storage the design costs compared with the data itself'],
        ],
      },
    },
    {
      id: 'what-you-build',
      title: 'What you will build in this minor',
      body: [
        'Over five chapters you build **lsmkv**, a working LSM storage engine in Go, Python, or C++, starting from an almost empty repository. Each chapter adds one box from the diagrams above, and each ends with tests that prove it works.',
      ],
      table: {
        headers: ['Chapter', 'You build', 'Done when'],
        rows: [
          ['**01 · Memtable**', 'A skiplist that keeps keys sorted, tombstones for deletes, ordered iteration', 'Random puts and deletes match a reference map, and a lookup takes a few dozen comparisons, not thousands'],
          ['**02 · Write-ahead log**', 'Checksummed log records, append before acknowledging, replay on startup', 'Kill the process mid-write, restart, and nothing that was acknowledged is lost'],
          ['**03 · SSTable**', 'The on-disk file format: data blocks, an index, a footer', 'Thousands of keys on disk, and any lookup reads exactly one block instead of the whole file'],
          ['**04 · Read path**', 'Bloom filters, newest-first search across files, range scans', 'Lookups for missing keys skip almost every file, and deleted keys stay deleted'],
          ['**05 · Compaction**', 'Merging files, dropping dead data, swapping files safely', 'File count and disk use go down, and every key still reads correctly'],
          ['**06 · Benchmark** (coming soon)', 'Tune or rework your engine, then run it against ours on the same machines and data', 'You get a report of how your design choices compare with the reference'],
        ],
      },
    },
    {
      id: 'how-chapters-work',
      title: 'How each chapter works',
      body: [],
      bullets: [
        '**Theory on the left, code on the right.** Each chapter opens with a short read, then sends you into the repository with clearly marked `TODO` blocks.',
        '**Small tasks.** A chapter has two to four tasks, and each turns green as you finish it, so progress shows up long before the chapter is done.',
        '**Tests decide.** When `make test` passes, the chapter is complete.',
        '**Your code carries forward.** Each chapter adds only the files it needs and starts from your own code for the earlier ones. Stuck on one? You can switch that chapter to our reference solution and keep going.',
      ],
      after: [
        '**What you need:** comfortable in the language you pick (Go, Python, or C++). No database or storage background; every idea is introduced when it is needed.',
      ],
      callout: {
        kind: 'scope',
        title: 'Deliberately left out',
        body: [
          'Production engines also have lock-free concurrent memtables, sequence numbers for snapshots, block compression, and transactions. They are worth knowing about, but each would double the size of a chapter. This minor builds the core all of them sit on.',
        ],
      },
    },
  ],
  takeaways: [
    'A storage engine is the part of a database that puts keys on disk and finds them again: put, get, delete, scan.',
    'B-trees update fixed-size pages in place, so every key lives in one place and reads are predictable, but random writes are expensive.',
    'An LSM tree never updates a file in place: it buffers writes in memory, writes sorted immutable files, and merges them later.',
    'That makes writes cheap and sequential, at the cost of reads checking several places and background compaction work.',
    'A delete is a write: a tombstone shadows older values until compaction removes both.',
    'RocksDB, LevelDB, Cassandra, ScyllaDB, HBase, and CockroachDB’s Pebble are all built this way, and their classic production problems are LSM behaviour.',
    'Across five chapters you build each piece in Go, Python, or C++: memtable, write-ahead log, SSTable, read path, and compaction.',
  ],
};
