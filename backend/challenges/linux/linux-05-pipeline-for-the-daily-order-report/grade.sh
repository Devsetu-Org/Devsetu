#!/usr/bin/env bash
# Linux-05: Investigation answers match pipelines on the live orders.csv / order-export.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

csv=/srv/orders/orders.csv
norm() { sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]\{1,\}/ /g' -e 's/[[:space:]]*$//' -e '/^$/d'; }

need_answer top-regions "fill Investigation with the top 3 regions by completed-order count"
want="$(in_box "awk -F, 'NR>1 && \$5==\"completed\" {print \$4}' $csv | sort | uniq -c | sort -rn | head -3" | norm)"
got="$(answer top-regions | norm)"
[[ "$got" == "$want" ]] \
  || fail "Investigation top-regions should be the 3 regions with the most completed orders, as 'count region' lines, highest first"
ok "top regions"

need_answer completed-total "fill Investigation with the sum of completed amounts"
want="$(in_box "awk -F, 'NR>1 && \$5==\"completed\" {s+=\$6} END {printf \"%.2f\", s}' $csv")"
got="$(answer completed-total | tr -d '[:space:]')"
awk -v a="$got" -v b="$want" 'BEGIN { exit !(a != "" && a + 0 == a && (a - b < 0.005 && b - a < 0.005)) }' \
  || fail "Investigation completed-total should be the sum of amount over completed orders (e.g. 12345.67); got '$got'"
ok "completed total"

need_answer failed-customers "fill Investigation with customers who had a failed order"
want="$(in_box "awk -F, 'NR>1 && \$5==\"failed\" {print \$3}' $csv | sort -u" | norm)"
got="$(answer failed-customers | norm)"
[[ "$got" == "$want" ]] \
  || fail "Investigation failed-customers should list each customer with at least one failed order, once, sorted"
ok "failed customers"

need_answer export-count "fill Investigation with how many completed-order lines order-export prints"
want="$(in_box "/opt/order-svc/bin/order-export 2>/dev/null | wc -l" | tr -d ' ')"
got="$(answer export-count | tr -d ' ')"
[[ "$got" == "$want" ]] \
  || fail "Investigation export-count should be the number of lines on order-export's normal output (stdout), not including warnings"
ok "export stdout count"

need_answer warning-count "fill Investigation with how many warning lines order-export prints"
want="$(in_box "/opt/order-svc/bin/order-export 2>&1 >/dev/null | wc -l" | tr -d ' ')"
got="$(answer warning-count | tr -d ' ')"
[[ "$got" == "$want" ]] \
  || fail "Investigation warning-count should be the number of warning lines on order-export's stderr"
ok "export stderr count"

pass "daily order report Investigation matches the machine"
