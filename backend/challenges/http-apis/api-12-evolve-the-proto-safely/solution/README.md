# Solution — Proto evolution

Add `bool is_captain = 5;` (new number). Include captain in JSON responses. Write `answers/proto-evolution.md` explaining that reusing field `3` would decode batting_order as a bool on old/new clients and corrupt the wire.
