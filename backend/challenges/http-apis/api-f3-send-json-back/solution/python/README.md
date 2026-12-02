# Solution — Send JSON Back

Read `Content-Length`, `json.loads` the body (errors → **400**). Append a ball with a new id, save the store, respond **201** with `Content-Type: application/json` and `{"ball": …}`.
