# You vs You v4.0: The Complete Athlete Update

**Build 4.0.3, 27 December 2026.** Two Push B changes at Noah's request: single-arm cable triceps extension (2 x 12-15) is the last lift, and seated DB shoulder press moves to straight after incline DB press so both use one bench. The first v4.0 build missed 20 requirements of the brief. A line-by-line audit found them and they are built here. Not yet deployed, and not yet run against Noah's real data (see section 12).

## 1. What was built

- **Data:** permanent exercise ids, set ids, session ids, program versions, a prescription copy inside every session, automatic backup before upgrading, recovery of unfinished, edited, deleted or conflicting workouts, JSON backup and restore, CSV export, server backup browser.
- **Records:** heaviest weight, best reps at each weight, single-set volume, session volume (extra-set records marked as such), estimated 1RM, working-set comparison. Tap any of them to see the maths.
- **Progression:** double progression, judged only against the same lift on the same rotation day in the same rep range. Seven calls plus deload and a manual option, each with a reason. Handles mixed weights, top sets, uneven dumbbell racks, large equipment jumps, missing RIR, pain and compromised technique.
- **Training:** set types, optional per-set RIR and technique, target RIR, rest timer, warm-ups, swaps, reordering, deload mode, fatigue flag, pain follow-up.
- **Program:** PPL-8 v2 active, v1 and Foundation archived and selectable, full editor, the coach's three optional volume changes switched off.
- **Muscles:** 17 groups, direct and indirect sets kept apart, planned week, current rotation and real last 7 days.
- **Motivation:** scoring v2, goals with The 225 Challenge, milestones, share cards.
- **Athlete:** food targets and phases, bodyweight averages, measurements, body composition, private photos, trends, cardio totals, YVY-WORKOUT v2 export.

**Added by the audit (4.0.1):** prescription version on every lift, bar and stack labels, tappable food and bodyweight averages, average reps and top-of-range counts, program and day records, manual progression option, 0-1 RIR note for final isolation sets, RIR per muscle, group totals, technique variations, possible-gap notes, back extension against RDL counts, practice sets for new lifts, measurement goals, frequency chart, reps then and now plus a progression summary in the export, rest defaults by category, export preferences, exact gym weight lists, cardio per rotation, full recovery history. Fixed: flat bench as the second lift on Push B was given a full warm-up.

## 2. Files

New: `calc.js`, `ex-db.js`, `programs.js`, `store.js`, `engine.js`, `legacy-v3.js`, `app-session.js`, `app-lifts.js`, `app-program.js` (all in `public/`), `netlify/functions/photos.js`, `tests/`, this file.
Rewritten: `app.js`, `app-extras.js`, `app-export.js`, `app-points.js`, `netlify/functions/state.js`, `README.md`.
Edited: `app-circuits.js`, `circuits-data.js`, `styles.css`, `index.html`, `sw.js`, `netlify/functions/health.js`, `package.json`, `MANUAL.md` (one note at the top).
Unchanged: `program-data.js`, `ppl-data.js`, `exercise-meta.js`, `fonts.css`, `manifest.json`, icons, routine images, `netlify.toml`.

## 3. Migration

Data format 4 to 5. It runs the first time v4 opens on a device and gives the same result on every device. Lists became records with their own change times, so two devices merge record by record. The v3 copy on the phone is never written to again. The server copies the v3 data to `pre-v4-...` before the first v4 save, and refuses the save if that copy fails. A phone still running v3.5 cannot overwrite v4 data.

Changed on purpose: Pull A "Chest Supported DB row" history moved to the plate-loaded row (Noah confirmed). Macro fields saved as 0 became "not recorded", because v3 wrote 0 for blanks. Sessions opened with nothing logged are not carried over.

## 4. Data preservation

Tested by running the real v3.5.0 code on a made-up history, upgrading it, and comparing: every weight, unit, rep and timestamp identical, every session's points identical, lifetime total identical.

## 5. Mathematical audit: errors found in v3.5.0

Each was reproduced in the shipped code.

| # | Error | Effect |
|---|---|---|
| 1 | "Work" was always in pounds, even in kg mode | 90 kg x 6 showed as 1,190 instead of 540 |
| 2 | Switching kg/lb mid-workout re-saved rounded weights | 225 lb became 102.1 kg (225.09 lb) |
| 3 | Reps from unloaded lifts were added to weight volume | 1,000 lb-reps + 15 reps showed as 1,015 |
| 4 | Push B results replaced the Push A bench target | Push A asked you to beat 155 lb x 12 after 205 lb x 5 |
| 5 | Only weight x reps counted as a record | A heavier single was never a record |
| 6 | Blank RIR reduced muscle set counts by 15% | Planned volume looked lower than it was |
| 7 | An 8-day total was compared with a 7-day guide | About 14% too high |
| 8 | Extra sets earned unlimited points | Junk volume paid |
| 9 | Dumbbell and one-arm volume was not combined | Two 30 kg dumbbells x 10 counted as 300, not 600 |
| 10 | Pounds-to-kg factor was rounded, and kg weigh-ins were rounded to 0.1 lb | Tiny |
| 11 | Bodyweight change always said "lb" | Wrong unit in kg mode |
| 12 | Food import could not read `date \| kcal \| P` without labels | Lines skipped |
| 13 | Distance was calculated for bikes and ellipticals | Invented distance |

Also found, not maths: an old open tab could overwrite newer workouts on the server, a workout crossing midnight became a second session, and cardio-only days broke the streak.

## 6. Corrected

All of the above. Volume, records and conversions now come from one file, `calc.js`.

## 7. Tests

See the totals at the end of this file. The set covers the maths table in the brief, the v3 upgrade, every screen, logging, progression, points, goals, food, two-device syncing and the server functions. Also checked by hand-driving real Chrome at phone size: typing sets, offline reopening with the server off, and speed with 451 workouts stored.

## 8. Program

Push A 24, Pull A 23, Legs A 20, Push B 22, Pull B 20, Legs B 20. Total 129. Push B ends with single-arm cable triceps extension, 2 x 12-15, the same as Push A. It was an optional extra in the brief and is now planned.

## 9. Unsettled history

Listed in the app under Settings, "Old records I could not settle". Six old-program names that may be the same lift (one tap to join), old spreadsheet peaks that do not fit their own log (such as 1120 lb x 10), and any session with no date. Reps the old spreadsheet filled in count for weight only.

## 10. Not possible, or limited

- **iPhone vibration:** iOS does not allow it for web apps. There is an optional beep, only while the app is on screen.
- **Rest alerts with the phone locked:** not possible without push notifications. The countdown is still correct when you come back.
- **Old photos in backup files:** progress photos are left out of JSON backups on purpose, for privacy.
- **Old points under new rules:** not recalculated. Rotations before and after v4 are not a perfect comparison.

## 11. Decisions made without explicit instruction

- Barbell weight is read as bar included. Bulgarian split squats are read as two dumbbells. Single-arm cable lifts count both arms. All changeable per lift.
- Weight steps are guesses until set (2.5 kg barbell and dumbbell, 5 kg machines).
- A jump over 10% asks for two extra reps first.
- One pain report pauses increases until one pain-free session. Repeated reports need two.
- The muscle guide is 8 to 20 sets a week, shown as context only.
- Estimated 1RM ignores sets over 10 reps.
- Final-set RIR now applies only to the last set for points, so a typical session scores a little lower than under v1.
- A rotation still ends when the day number stops moving forward, as in v3.

## 12. Release checklist

- [x] Automated tests pass
- [x] Opens and logs with no signal
- [x] v3 data survives the upgrade (made-up history)
- [ ] Noah's real backup upgraded and checked
- [ ] Backup downloaded from the live app
- [ ] Deployed, then Settings, Sync diagnostics all green
- [ ] Second device opened and both show the same history
- [ ] Weight steps set for the main lifts

## Test totals

```
Maths: 40 passed, 0 failed
App: 237 passed, 0 failed
Server: 24 passed, 0 failed
```
