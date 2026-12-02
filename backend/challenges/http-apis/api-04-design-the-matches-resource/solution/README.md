# Solution — Design the Matches Resource

Implement the REST table in README. Unknown ids → 404. Invalid body → 422. PATCH/abandon when status is not `scheduled` → 409. Create → 201 + `Location: /matches/{id}`.
