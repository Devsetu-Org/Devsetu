/** Databases track readings (blogs) interleaved with labs. */

import { PLAY_DOMAINS } from './playCatalog';
import type { K8sReading, K8sTrackItem } from './k8sReadings';
import { DATABASES_READINGS_B1_B3 } from './databasesReadingsB1B3';
import { DATABASES_READINGS_B4_B9 } from './databasesReadingsB4B9';

export const DATABASES_LABS_PATH = '/track/software-engineer/databases';
export const DATABASES_READINGS_BASE = `${DATABASES_LABS_PATH}/read`;

export function databasesReadingPath(slug: string): string {
  return `${DATABASES_READINGS_BASE}/${slug}`;
}

export const DATABASES_READINGS: K8sReading[] = [
  {
    id: 'what-is-a-database',
    slug: 'what-is-a-database',
    trackId: 'B0',
    eyebrow: '',
    title: 'What is a database?',
    showBlogStamp: true,
    gatedByChallengeId: 'db-00-orient-in-the-booking-data',
    lede:
      'Before you write SQL or open a lab shell, get the words straight: the **database** (data on disk), the **DBMS** (software that runs on a machine), the **psql client** you use in Part A labs to talk to that server, how **SQL** fits in, and — when the data is tables — what a relational database looks like.',
    sections: [
      {
        id: 'what-is-a-database',
        title: 'What is a database?',
        body: [
          'Strictly speaking, a **database** is **not** a process. It is the **organized collection of data stored on disk** — the files that hold your tables, rows, and indexes. That collection is the product’s long-term memory: who the customers are, which orders exist, what was paid.',
          'The shape of that data matters. **If it is stored as tables** (grids of rows and columns that can relate to each other), we call it a **relational database**. Other shapes exist (documents, key–value, and more); this track focuses on the relational kind.',
          'Your app’s **RAM** is not that memory. Variables vanish when the app stops. Facts that must survive live in the database **on disk** — not only inside a running process.',
        ],
        callout: {
          kind: 'idea',
          title: 'Database = the data',
          body: [
            'Files on disk: tables, rows, indexes — the organized store.',
            'Tables as that store → **relational** database.',
          ],
        },
        figure: {
          animation: 'db-app-forgets',
          animate: true,
          imageAlt:
            'Two lanes after a crash: app RAM chips vanish and show empty; database-on-disk chips stay with a kept badge.',
          caption:
            'Crash clears app RAM. The same orders stay in the database files on disk.',
          flush: true,
        },
        after: [
          'Something has to **read and write** those files and answer questions. That is the DBMS — and in labs, a small client program that talks to it.',
        ],
      },
      {
        id: 'what-is-a-dbms',
        title: 'What is a DBMS?',
        body: [
          'A **DBMS** — **database management system** — is the **software you install and run on a machine**: PostgreSQL, MySQL, Oracle, SQLite, and others. Once started, it is a **background process** (often called the **database server**): it **listens** for connections, runs queries, and **reads and writes** the database files on disk.',
          'Strictly: the **database** is still the **data on disk**. The **DBMS** is the program that manages that data. The machine is just where that program runs.',
        ],
        bullets: [
          '**Machine** — the computer (or lab VM) where the DBMS runs.',
          '**DBMS / server** — software + running process (Postgres…): listens, reads, writes.',
          '**Database** — the organized data on disk (tables, rows, indexes).',
        ],
        figure: {
          animation: 'db-dbms-is-software',
          animate: true,
          imageAlt:
            'Application sends SQL to a machine frame containing a DBMS process card stacked above a database-on-disk card, with a reads/writes arrow between them.',
          caption:
            'On a machine: the DBMS runs and talks to the database files on disk.',
          flush: true,
        },
        after: [
          'In industry, people often say **“DB”** when they mean the **DBMS process** — “Postgres DB,” “Oracle DB.” Strictly, **DB** is the data and **DBMS** is the software; everyday talk blurs them. Know both.',
          'In a real product, the **booking app** is usually the program that connects to Postgres. In **Part A** of this track you are not writing that app yet — you connect **yourself**, with a client, the same way ops and support often do.',
        ],
      },
      {
        id: 'psql-lab-client',
        title: 'psql: the client in Part A labs',
        body: [
          '**PostgreSQL** (often shortened to **Postgres**) is an open-source **relational DBMS** — the database server these Part A labs run.',
          '**psql** is the official **command-line client** for that server. It is a separate program from Postgres itself. You type SQL (and a few backslash helpers) into **psql**; **psql** opens a **connection** to the Postgres process on the lab machine; Postgres runs the query against the **database files** and sends the result set back for psql to print.',
          'That is the whole Part A interaction loop: **you → psql (client) → Postgres (DBMS / server) → database on disk**. The terminal on the left of the lab is where you run that client. You are talking to the server **directly**, not through a web API — perfect for learning to read and later write SQL.',
        ],
        bullets: [
          '**Client** — `psql` (or later a GUI, or an app’s database driver). Sends SQL, shows rows.',
          '**Server** — the Postgres DBMS process listening on the lab machine.',
          '**Database** — e.g. `showspot` — the data files that server manages.',
          '**SQL** — the language on the wire between client and server.',
        ],
        callout: {
          kind: 'idea',
          title: 'Client ≠ server',
          body: [
            '`psql` does not store your tables. It only forwards SQL and prints answers.',
            'If the Postgres process is down, psql has nothing to talk to — the client alone is not the database.',
          ],
        },
        after: [
          'The next cheat-sheet post lists the exact `psql` and SQL keywords you will reuse in every early lab. First finish the picture: SQL as the language, then what a table looks like.',
        ],
      },
      {
        id: 'languages-to-talk',
        title: 'SQL is the language on that connection',
        body: [
          'Whatever the client is — `psql` today, or an app driver later — it speaks **SQL** to the DBMS: ask (`SELECT`), add (`INSERT`), change (`UPDATE`), or remove (`DELETE`).',
          'Day to day, **SQL is the language you live in**. Vendors add dialects; the core ideas transfer.',
        ],
        code: {
          language: 'sql',
          filename: 'ask.sql',
          code: `-- which columns, from which table, which rows
SELECT id, status, total_cents
FROM orders
WHERE status = 'pending';`,
        },
        callout: {
          kind: 'tip',
          title: 'Read first, write later',
          body: [
            '`SELECT` asks without changing stored data. `INSERT` / `UPDATE` / `DELETE` change rows on disk.',
            'Until a lab asks you to change something, stay with `SELECT`.',
          ],
        },
        after: [
          'Map so far: database = data on disk; DBMS = server process; psql = your lab client; SQL = what you type. Next: open one relational table and name the pieces.',
        ],
      },
      {
        id: 'relational-look',
        title: 'How a relational database looks',
        body: [
          'Because this track’s **database on disk** stores data as **tables**, it is **relational**. Each table is one kind of thing — an **entity**: customers, orders, payments. Tables can point at each other with ids.',
          'Inside a table, a **row** is one instance of that thing (one customer, one order). A **column** is one fact about every row (name, status, amount). The set of columns is the table’s **shape** — its schema.',
        ],
        bullets: [
          '**Table** — a named grid for one kind of entity (`customers`, `orders`).',
          '**Row** — one record; one real-world instance.',
          '**Column** — one attribute shared by every row in that table.',
          '**Primary key** — a column (often `id`) that uniquely names each row so nothing collides.',
        ],
        figure: {
          animation: 'db-table-anatomy',
          animate: true,
          imageAlt:
            'A labeled table named customers with columns id, name, email. Three rows light up; the id column is marked primary key.',
          caption:
            'Entity → table on disk. One row = one thing. Columns = the facts you store. Primary key names the row.',
          flush: true,
        },
        after: [
          'Orders usually store a **customer id**, not a full copy of the customer’s name on every order. That id is a **foreign key** — a pointer to another table’s primary key. Following those pointers is what **joins** are for; the next reading goes deep. For now, know that tables stay tidy because details live once and ids link them.',
        ],
      },
      {
        id: 'what-next',
        title: 'What to learn next',
        body: [
          'You have the Part A picture: database on disk, Postgres as DBMS/server, **psql as your client**, SQL as the language, tables as the shape of relational data.',
          'Next: skim the **SQL & psql cheat sheet** for commands, then open **Lab 1** (`Get Oriented…`) and practice reading the **existing** ShowSpot model one table at a time. Joins come after that.',
        ],
      },
      {
        id: 'optional-er-modelling',
        title: 'Optional: design a model before you only consume one',
        body: [
          'Lab 1 hands you a finished ShowSpot schema on purpose — you learn to **read** a live data model. Designing tables from a blank page is a different skill: **ER modelling** (entities, keys, relationships), writing the design down, then turning it into `CREATE TABLE` DDL.',
          'If you want that practice **before** you only explore ShowSpot’s ready-made ER diagram, open the optional chapter **Design a data model (Maple Library)** — two short labs. Maple is the institute’s central library; librarians used paper ledgers for members, books, and loans:',
        ],
        bullets: [
          '**Optional lab 1** — Investigation: name the entities and pick the modelling / relationship choices from the ledger facts.',
          '**Optional lab 2** — Open-ended practice: build that schema in Postgres. No graded Submit.',
        ],
        after: [
          'These labs are **not** required for Chapter 1. Skip them if you want to jump straight into ShowSpot; come back anytime when you want to design a schema yourself.',
        ],
      },
    ],
    takeaways: [
      'A database is the organized data on disk; a DBMS (Postgres) is the server process that manages it.',
      'In Part A labs, **psql** is the client: you → psql → Postgres → database files.',
      'SQL is the language on that connection; people often say “Postgres DB” for the running server.',
      'ShowSpot’s schema is given; the optional Maple Library labs are a first ER model (investigate → open-ended CREATE TABLE practice) if you want to design one yourself.',
    ],
    relatedLabs: [
      {
        challengeId: 'db-00-orient-in-the-booking-data',
        label: 'Open the database and look around',
      },
      {
        challengeId: 'db-opt-01-er-model-quickcart',
        label: 'Optional: investigate Maple Library ledgers',
      },
      {
        challengeId: 'db-opt-02-ddl-quickcart',
        label: 'Optional: build Maple Library schema (practice)',
      },
    ],
  },

  {
    id: 'sql-and-psql-basics',
    slug: 'sql-and-psql-basics',
    trackId: 'B0b',
    eyebrow: 'Cheat sheet',
    title: 'SQL and psql basics',
    showBlogStamp: true,
    gatedByChallengeId: 'db-00-orient-in-the-booking-data',
    lede:
      'You already know the Part A loop: **you → psql (client) → Postgres (server) → database on disk**. This page is the pocket reference — SQL keywords before joins, psql meta-commands, and a few shell habits. Reopen it while you work.',
    sections: [
      {
        id: 'why-a-sheet',
        title: 'Why a separate cheat sheet',
        body: [
          'The previous post explained **what** a database, DBMS, and **psql client** are. This page is only a **reference card**: commands to scan while the terminal is open. It stops **before JOIN** — relationships come in the next concept blog.',
        ],
      },
      {
        id: 'sql-read-keywords',
        title: 'SQL keywords (before joins)',
        body: [
          'Most early questions are one table: pick columns, pick the table, filter rows, maybe sort and limit. Read the statement top to bottom.',
        ],
        figure: {
          animation: 'db-sql-sentence',
          animate: true,
          imageAlt:
            'Five chips in order: SELECT which columns, FROM which table, WHERE which rows, ORDER BY sort, LIMIT cap rows.',
          caption: 'The core read sentence — still no JOIN.',
          flush: true,
        },
        bullets: [
          '**SELECT** — which columns (or `*` for all; prefer naming columns).',
          '**FROM** — which table.',
          '**WHERE** — keep only matching rows (`=`, `<>`, `<`, `>`, `<=`, `>=`, `LIKE`, `IN (…)`, `IS NULL` / `IS NOT NULL`).',
          '**AND** / **OR** / **NOT** — combine or flip conditions in `WHERE`.',
          '**ORDER BY** — sort (`ASC` default, `DESC` for reverse).',
          '**LIMIT** — return at most N rows (handy while exploring).',
          '**DISTINCT** — unique values in the selected columns.',
          '**AS** — rename a column in the result (`total_cents AS amount`).',
        ],
        code: {
          language: 'sql',
          filename: 'read.sql',
          code: `SELECT id, status, total_cents
FROM orders
WHERE status = 'pending'
  AND total_cents >= 1000
ORDER BY created_at DESC
LIMIT 20;`,
        },
        after: [
          'End every SQL statement with a semicolon (`;`) when you type it in `psql`.',
        ],
      },
      {
        id: 'sql-write-keywords',
        title: 'Write keywords (know the names)',
        body: [
          'You will mostly **read** in the first labs. Still recognize the change verbs — later blogs use them carefully with `WHERE`:',
        ],
        bullets: [
          '**INSERT INTO … VALUES …** — add rows.',
          '**UPDATE … SET … WHERE …** — change matching rows (never skip `WHERE` by accident).',
          '**DELETE FROM … WHERE …** — remove matching rows.',
        ],
        callout: {
          kind: 'tip',
          title: 'Read vs write',
          body: [
            '`SELECT` does not change stored data.',
            'Until a lab asks you to change rows, stay on `SELECT`.',
          ],
        },
      },
      {
        id: 'psql-client',
        title: 'psql commands (the client)',
        body: [
          'Same **psql client** as in the last post — here are the meta-commands you will type most. In these labs you often land already connected to the `showspot` database. Meta-commands start with a backslash (`\\`) — they are **not** SQL.',
        ],
        figure: {
          animation: 'db-psql-meta',
          animate: true,
          imageAlt:
            'Four psql meta-command chips: backslash dt list tables, backslash d orders describe, backslash x wide display, backslash q quit.',
          caption: 'Backslash commands inspect and control the client; SQL asks for data.',
          flush: true,
        },
        bullets: [
          '**\\dt** — list tables in the current schema.',
          '**\\d tablename** — columns, types, PK / FK hints for one table.',
          '**\\d+ tablename** — a bit more detail.',
          '**\\x** — toggle expanded (vertical) display for wide rows.',
          '**\\l** — list databases (when you need it).',
          '**\\c dbname** — connect to another database.',
          '**\\timing** — show how long each query took.',
          '**\\q** — quit psql.',
          '**\\?** — help for meta-commands · **\\h SELECT** — help for a SQL keyword.',
        ],
        code: {
          language: 'sql',
          filename: 'session.sql',
          code: `-- inside psql
\\dt
\\d customers
SELECT COUNT(*) FROM venues;
\\q`,
        },
        after: [
          'Lab tip: paste multi-line SQL, end with `;`, then Enter. Meta-commands like `\\dt` run on Enter without `;`.',
        ],
      },
      {
        id: 'shell-basics',
        title: 'Shell basics on the lab box',
        body: [
          'You reach `psql` from a Linux shell. A few commands keep you oriented around answers and tickets:',
        ],
        bullets: [
          '**pwd** — where you are · **ls** — list files · **cd path** — change directory.',
          '**cat file** — print a file · **less file** — scroll a long file (`q` to quit).',
          '**psql** — open the client (labs set `PG*` env so a plain `psql` works).',
          '**psql -f ~/answers/query.sql** — run a saved SQL file against the database.',
          '**nano ~/answers/query.sql** or edit in the SQL tab — both write the same answers file.',
        ],
        callout: {
          kind: 'idea',
          title: 'Two places to write SQL',
          body: [
            'The **SQL** tab autosaves to `~/answers/query.sql`.',
            'You can also edit that file in the shell; Submit grades what is on disk.',
          ],
        },
      },
      {
        id: 'what-next',
        title: 'What to learn next',
        body: [
          'Keep this page handy for db-00 and early Chapter 1. When you need details from another table, open **Related tables and joins** — that is where `JOIN` and foreign keys take over.',
        ],
      },
    ],
    takeaways: [
      'Core read shape: SELECT → FROM → WHERE → ORDER BY → LIMIT (no JOIN yet).',
      'AND / OR / NOT combine filters; DISTINCT and AS tidy the result.',
      'psql meta-commands (`\\dt`, `\\d`, `\\x`, `\\q`) inspect the DBMS; SQL asks for rows.',
      'Save graded SQL under `~/answers/` (`psql -f` or the SQL tab).',
    ],
    relatedLabs: [
      {
        challengeId: 'db-00-orient-in-the-booking-data',
        label: 'Orient with \\dt, SELECT, WHERE',
      },
      {
        challengeId: 'db-01-your-first-select',
        label: 'First multi-table support query',
      },
    ],
  },

  ...DATABASES_READINGS_B1_B3,
  ...DATABASES_READINGS_B4_B9,
];

export function getDatabasesReading(slug: string | null | undefined): K8sReading | null {
  if (!slug) return null;
  // Legacy B0 slug → new opener
  if (slug === 'how-application-data-lives') {
    return DATABASES_READINGS.find((r) => r.id === 'what-is-a-database') || null;
  }
  return DATABASES_READINGS.find((r) => r.slug === slug || r.id === slug) || null;
}

export function listDatabasesReadings(): K8sReading[] {
  return DATABASES_READINGS;
}

const DATABASES_READINGS_BEFORE_LABS = [
  'what-is-a-database',
  'sql-and-psql-basics',
] as const;

const DATABASES_READINGS_AFTER_CHALLENGE: Record<string, string[]> = {
  'db-00-orient-in-the-booking-data': ['related-tables-and-joins'],
  'db-04-left-join-find-orphan-records': ['groups-aggregates-and-having'],
  'db-07-group-by-and-having': ['windows-and-readable-sql'],
  'db-09-window-functions-running-total': ['careful-writes-and-transactions'],
  'db-11-insert-update-delete-safely': ['indexes-plans-and-one-query'],
  'db-15-n-plus-one-one-query-instead-of-fifty': ['from-api-to-database'],
  'data-02-model-22-yards': ['constraints-and-consistent-counters'],
  'data-04-the-score-that-drifted': ['evolve-without-stopping-writes'],
  'data-08-stop-requests-hanging': ['correctness-under-concurrency'],
};

export function listDatabasesTrackItems(): K8sTrackItem[] {
  const panel = PLAY_DOMAINS.find((d) => d.id === 'software-engineer')?.panels.find(
    (p) => p.id === 'databases',
  );
  const challengeIds = panel?.challengeIds ?? [];
  const items: K8sTrackItem[] = [];

  for (const readingId of DATABASES_READINGS_BEFORE_LABS) {
    items.push({
      type: 'reading',
      id: `reading:${readingId}`,
      readingId,
    });
  }

  for (const challengeId of challengeIds) {
    items.push({ type: 'challenge', id: `challenge:${challengeId}`, challengeId });
    for (const readingId of DATABASES_READINGS_AFTER_CHALLENGE[challengeId] ?? []) {
      items.push({
        type: 'reading',
        id: `reading:${readingId}`,
        readingId,
      });
    }
  }

  return items;
}
