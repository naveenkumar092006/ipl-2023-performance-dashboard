# IPL 2023 Performance Analytics

An interactive, glass styled performance dashboard built from Cricsheet IPL ball by ball records. The season is kept visible throughout the UI. Data transformations are reproducible and the metric formulas live centrally in `src/analytics.js`.

## Run locally

```powershell
npm install
npm run dev
```

Create a production bundle with `npm run build`. The dashboard is client side and does not need a backend.

## Data and reproducibility

- Upstream source: [Cricsheet IPL JSON archive](https://cricsheet.org/downloads/), archive JSON format v1.3.0.
- License: Open Data Commons Attribution License (ODC-By). See `data/source/LICENSE.txt`; Cricsheet is attributed in the UI and below.
- The source archive is retained at `data/source/ipl_json.zip`. The original 74 IPL 2023 JSON match files are kept unmodified in `data/raw/2023/`.
- Prepare the app dataset with `python scripts/prepare_data.py`. It filters `info.season == 2023`, standardizes the historical team label Royal Challengers Bangalore to Royal Challengers Bengaluru, and writes `public/data/ipl2023.json`.
- Season coverage: 74 matches, 147 innings, 17,863 delivery records, 10 teams, and 12 venues. One match has only one represented innings. No missing batter or bowler labels and no duplicate delivery identities were found in the extracted season files.

### Attribution

Match data: Cricsheet, [cricsheet.org](https://cricsheet.org/), licensed under ODC-By. The data was filtered to IPL 2023 and team names were standardized as described above.

## Metric notes

- Team runs include recorded extras; batter runs exclude extras.
- All recorded dismissals count as team wickets. Bowler wickets include bowled, caught, caught and bowled, lbw, stumped, and hit wicket; run-outs and other non-credited types are excluded.
- Batter balls faced exclude wides and include no-balls. Batting average is runs divided by dismissals; batting strike rate is runs per 100 balls faced.
- Bowler runs conceded include batter runs, wides, and no-balls; byes and leg-byes do not count against the bowler. Economy is conceded runs per legal over; bowling average is conceded runs per credited wicket; bowling strike rate is legal balls per credited wicket.
- An over is six legal balls. Powerplay is overs 1–6, middle overs 7–15, and death overs 16–20. Cricsheet indexes overs from zero, converted in the phase calculation.
- The best economy insight qualifies bowlers at 20 overs. Other leaderboards show the raw rankings.
- NRR is omitted because reliable tournament NRR needs DLS adjusted targets and allocated overs beyond the ball by ball event data used here. Partnerships are also omitted rather than inferred without a validated partnership model.
- Super over delivery records, when present, are included in season delivery totals. No-result matches remain in match counts and have no winner assigned. Toss patterns are descriptive associations, not causal claims.

## Dashboard views

Overview, teams, players, batting, bowling, over phases, matches and scorecards, venues, toss outcomes, metric drill-downs, and a data dictionary. Team and venue filters recalculate the dashboard from the selected match set. KPI cards and key chart elements open detail views.

## Source files

- `scripts/prepare_data.py`: raw archive to app JSON extraction.
- `src/analytics.js`: season calculations and metric definitions.
- `src/main.jsx`: dashboard pages, controls, charts, and drill-downs.
- `src/styles.css`: glass panels, responsive layouts, motion, and reduced motion rules.

