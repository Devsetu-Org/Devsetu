# Solution — Talk to a Server by Hand

The server is on port **8000** in your lab.

```bash
curl -v http://127.0.0.1:8000/
curl -v -X POST -d '{"x":1}' http://127.0.0.1:8000/
curl -v -X POST -H 'Content-Type: application/json' -d '{"x":1}' http://127.0.0.1:8000/
curl -v http://127.0.0.1:8000/hello
curl -v http://127.0.0.1:8000/HELLO
curl -v -X PUT -d anything http://127.0.0.1:8000/
```

Record status codes, the Allow header on PUT, and that paths are case-sensitive in the **Investigation** form, then Submit.
