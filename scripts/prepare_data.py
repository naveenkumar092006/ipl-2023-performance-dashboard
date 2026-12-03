"""Reproducibly extract IPL 2023 from the unmodified Cricsheet IPL JSON archive."""
from __future__ import annotations

import json
import shutil
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ARCHIVE = ROOT / "data" / "source" / "ipl_json.zip"
RAW_DIR = ROOT / "data" / "raw" / "2023"
OUTPUT = ROOT / "public" / "data" / "ipl2023.json"
TEAM_NAMES = {"Royal Challengers Bangalore": "Royal Challengers Bengaluru"}


def main() -> None:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    matches, deliveries = [], []
    with zipfile.ZipFile(ARCHIVE) as archive:
        for filename in archive.namelist():
            if not filename.endswith(".json"):
                continue
            raw = archive.read(filename)
            obj = json.loads(raw)
            info = obj.get("info", {})
            if str(info.get("season")) != "2023":
                continue
            (RAW_DIR / filename).write_bytes(raw)  # raw Cricsheet JSON, unchanged
            match_id = filename[:-5]
            normalized_teams = [TEAM_NAMES.get(t, t) for t in info.get("teams", [])]
            outcome = info.get("outcome", {})
            if outcome.get("winner"):
                outcome["winner"] = TEAM_NAMES.get(outcome["winner"], outcome["winner"])
            toss = info.get("toss", {})
            if toss.get("winner"):
                toss["winner"] = TEAM_NAMES.get(toss["winner"], toss["winner"])
            match = {
                "id": match_id,
                "date": (info.get("dates") or [None])[0],
                "venue": info.get("venue", "Unknown venue"),
                "city": info.get("city"),
                "teams": normalized_teams,
                "toss": toss,
                "outcome": outcome,
                "winner": outcome.get("winner"),
                "playerOfMatch": (info.get("player_of_match") or [None])[0],
                "eventMatch": info.get("event", {}).get("match_number"),
                "oversLimit": info.get("overs", 20),
                "innings": [],
            }
            for ix, inning in enumerate(obj.get("innings", []), 1):
                team = TEAM_NAMES.get(inning.get("team", "Unknown"), inning.get("team", "Unknown"))
                inning_number = len(match["innings"]) + 1
                match["innings"].append({"number": inning_number, "team": team})
                for over in inning.get("overs", []):
                    over_number = over.get("over", 0)
                    for ball_number, d in enumerate(over.get("deliveries", []), 1):
                        extras = d.get("extras", {})
                        wickets = d.get("wickets", [])
                        deliveries.append({
                            "matchId": match_id, "innings": inning_number, "team": team,
                            "bowlingTeam": next((t for t in normalized_teams if t != team), "Unknown"),
                            "over": over_number, "ball": ball_number,
                            "batter": d.get("batter"), "nonStriker": d.get("non_striker"),
                            "bowler": d.get("bowler"), "runs": d.get("runs", {}).get("batter", 0),
                            "extras": sum(extras.values()), "total": d.get("runs", {}).get("total", 0),
                            "extrasTypes": extras, "wickets": wickets,
                            "nonBoundary": d.get("non_boundary", False),
                        })
            matches.append(match)
    result = {"source": "Cricsheet IPL JSON", "season": "2023", "matches": matches, "deliveries": deliveries}
    OUTPUT.write_text(json.dumps(result, separators=(",", ":")), encoding="utf-8")
    print(f"Prepared {len(matches)} matches and {len(deliveries)} delivery records -> {OUTPUT}")


if __name__ == "__main__":
    main()
