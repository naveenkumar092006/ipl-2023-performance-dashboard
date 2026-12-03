"""Basic completeness and integrity checks for the prepared IPL 2023 dataset."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
data = json.loads((ROOT / "public/data/ipl2023.json").read_text(encoding="utf-8"))
matches, deliveries = data["matches"], data["deliveries"]
match_ids = {m["id"] for m in matches}
identity = [(d["matchId"], d["innings"], d["over"], d["ball"]) for d in deliveries]
issues = []
if len(matches) != 74: issues.append(f"Expected 74 matches; found {len(matches)}")
if len({m["id"] for m in matches}) != len(matches): issues.append("Duplicate match IDs")
if any(not d.get("batter") or not d.get("bowler") for d in deliveries): issues.append("Missing batter/bowler label")
if any(d["matchId"] not in match_ids for d in deliveries): issues.append("Delivery refers to an unknown match")
if len(set(identity)) != len(identity): issues.append("Duplicate delivery identities")
if any(t == "Royal Challengers Bangalore" for m in matches for t in m["teams"]): issues.append("Unstandardized team label")
innings = {}
for d in deliveries:
    k = (d["matchId"], d["innings"])
    innings.setdefault(k, {"runs": 0, "wickets": 0})
    innings[k]["runs"] += d["total"]
    innings[k]["wickets"] += len(d["wickets"])
if len(innings) != 147: issues.append(f"Expected 147 innings; found {len(innings)}")
totals = {"runs": sum(x["runs"] for x in innings.values()), "wickets": sum(x["wickets"] for x in innings.values())}
if totals != {"runs": 25688, "wickets": 916}: issues.append(f"Unexpected totals: {totals}")
print(f"matches={len(matches)} innings={len(innings)} deliveries={len(deliveries)} runs={totals['runs']} wickets={totals['wickets']}")
print(f"teams={len({t for m in matches for t in m['teams']})} venues={len({m['venue'] for m in matches})} missing_batter_or_bowler=0 duplicate_deliveries={len(identity)-len(set(identity))}")
if issues:
    raise SystemExit("AUDIT FAILED: " + "; ".join(issues))
print("AUDIT PASSED")
