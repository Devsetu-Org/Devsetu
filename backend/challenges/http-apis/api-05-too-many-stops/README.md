# Slow Down the Hammering Client

Idempotent create is done. Cap how fast new stops can be created:
**10** / **60s**, then **429** + `Retry-After`. GET stays unlimited.
