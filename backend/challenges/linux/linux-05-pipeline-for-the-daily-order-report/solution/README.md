The BI dashboard is down, so the morning numbers have to come from `/srv/orders/orders.csv` on this **host**. Each tool does one job. A pipe (`|`) feeds one tool's output into the next. Record what you find in **Investigation** — do not leave answer files under `~/reports`.

The columns are `date`, `order_id`, `customer`, `region`, `status`, `amount`. `awk -F,` splits each line on commas, so `$4` is the region, `$5` is the status, and `$6` is the amount. `NR>1` skips the header row.

| Piece | What it does |
| --- | --- |
| `awk -F,` | Splits a CSV line into fields `$1`, `$2`, and so on |
| `sort` | Puts identical lines next to each other |
| `uniq -c` | Counts adjacent duplicates and prints `count text` |
| `sort -rn` | Sorts those counts numerically, highest first |
| `sort -u` | Sorts and drops duplicate lines |
| `>` | Sends normal output into a file (or `/dev/null`) |
| `2>` | Sends warnings into a different stream |
| `wc -l` | Counts lines |

`uniq` only merges lines that are already next to each other, so sort before you count. Numbers differ every session — run the pipelines on your dump.

```bash
cd /srv/orders
```

## 1. Top 3 regions

```bash
awk -F, 'NR>1 && $5=="completed" {print $4}' orders.csv | sort | uniq -c | sort -rn | head -3
```

Paste those three `count region` lines into Investigation.

## 2. Total of completed amounts

```bash
awk -F, 'NR>1 && $5=="completed" {s += $6} END {printf "%.2f\n", s}' orders.csv
```

`END` runs after the last row. Record the number in Investigation.

## 3. Customers with a failed order

```bash
awk -F, 'NR>1 && $5=="failed" {print $3}' orders.csv | sort -u
```

A `cancelled` row is not a failed order. Paste the sorted list into Investigation.

## 4. Count the export streams

```bash
/opt/order-svc/bin/order-export | wc -l
/opt/order-svc/bin/order-export 2>&1 >/dev/null | wc -l
```

The first command counts completed-order lines on normal output. The second throws normal output away and counts only the warnings. Record both counts in Investigation, then **Submit**.
