# Solution — GetPlayingXI

Implement `POST /match.v1.MatchService/GetPlayingXI` reading `data/store.json`. Return PlayingXI JSON matching the proto (`match_id`, `home`, `away`, players with batting_order / is_wicket_keeper). Unknown match → 404.
