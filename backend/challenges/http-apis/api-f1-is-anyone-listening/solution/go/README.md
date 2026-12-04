# Solution — Start the TravelBuddy Server

In `travelbuddy/main.go`, handle `/health` (status 200, JSON `{"ok": true}`), then replace the `os.Exit(1)` with `http.ListenAndServe("127.0.0.1:"+port, mux)`.
