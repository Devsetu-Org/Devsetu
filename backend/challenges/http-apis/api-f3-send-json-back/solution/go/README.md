# Solution — Send JSON Back

`io.ReadAll(r.Body)`, `json.Unmarshal`, validate `runs`, append + save, set `Content-Type` and `WriteHeader(201)`.
