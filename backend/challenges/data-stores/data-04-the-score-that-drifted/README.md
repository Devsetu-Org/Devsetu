# The Score That Drifted

Meena's tablet strip reads `innings.total_runs`. It drifted from `SUM(balls.runs)` after a messy correction.

Fix `record_ball` so the ball insert and the total bump happen in **one database transaction**. If either fails, roll back both.

Then **Submit** — the grader records a six and checks the strip against `SUM(runs)`.
