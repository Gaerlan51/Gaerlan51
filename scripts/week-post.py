#!/usr/bin/env python3
"""Print the week's Facebook post, with the clinics worked out rather than typed.

Four clinics run on alternating weeks — a Luzon week and a Cagayan de Oro week
— and three take patients by appointment any week. A post typed by hand every
Monday is the one place that can go wrong, so this prints it instead.

    python3 scripts/week-post.py              # this week
    python3 scripts/week-post.py --next       # next week
    python3 scripts/week-post.py --week 2027-02-15
    python3 scripts/week-post.py --weeks 4    # the next four, to schedule ahead

The schedule here must match the one the website uses: the data-week attributes
on the clinic picker in web/clinic/index.html, and WEEK_A, WEEK_OVERRIDES and
CLOSED in web/clinic/assets/clinic.js. When a clinic moves, change both.
"""

from __future__ import annotations

import argparse
import datetime as dt

# Week A is the Luzon week; week B is Cagayan de Oro. Anchored to a Monday Bong
# confirmed as a Las Piñas week.
WEEK_A = dt.date(2027, 1, 4)

# Weeks the alternation does not describe. Over the holidays the clinic sat in
# Cagayan de Oro two weeks running.
WEEK_OVERRIDES = {dt.date(2026, 12, 21): "B"}

SCHEDULED = [
    ("UPHD Medical Center", "A",
     "every other Tuesday 9 am–5 pm, Thursday 9–11 am"),
    ("LPCMC / City Med PT and Rehab", "A",
     "every other Monday and Friday 9–11 am, Wednesday 3–5 pm"),
    ("Binakayan Hospital Medical Center", "A",
     "every other Wednesday 9–11 am"),
    ("ACE Medical Center – Cagayan de Oro", "B",
     "every other Tuesday and Thursday 9 am–12 nn"),
]

BY_APPOINTMENT = [
    "St Francis Hospital and Medical Center",
    "GDI Physical Therapy and Acupuncture Clinic",
    "Pamplona Medical Center",
]

CLOSED = [
    dt.date(2026, 12, 24),
    dt.date(2026, 12, 25),
    dt.date(2026, 12, 30),
    dt.date(2026, 12, 31),
    dt.date(2027, 1, 1),
]

BOOKING_URL = "[BOOKING URL]"         # e.g. https://drinciongclinic.ph/clinic/#enquire


def monday_of(day: dt.date) -> dt.date:
    return day - dt.timedelta(days=day.weekday())


def letter_for(monday: dt.date) -> str:
    if monday in WEEK_OVERRIDES:
        return WEEK_OVERRIDES[monday]
    weeks = (monday - WEEK_A).days // 7
    return "A" if weeks % 2 == 0 else "B"


def span(monday: dt.date) -> str:
    """Monday to Saturday, written the way a person reads it."""
    saturday = monday + dt.timedelta(days=5)
    if monday.month == saturday.month:
        return f"{monday.day}–{saturday.day} {monday:%B}"
    return f"{monday.day} {monday:%B} – {saturday.day} {saturday:%B}"


def say_dates(dates: list[dt.date]) -> str:
    """"24, 25 and 31 December, and 1 January" — month named once per run."""
    runs: list[tuple[int, list[int]]] = []
    for date in dates:
        if runs and runs[-1][0] == date.month:
            runs[-1][1].append(date.day)
        else:
            runs.append((date.month, [date.day]))
    parts = []
    for month, days in runs:
        if len(days) > 1:
            written = ", ".join(str(day) for day in days[:-1]) + f" and {days[-1]}"
        else:
            written = str(days[0])
        parts.append(f"{written} {dt.date(2000, month, 1):%B}")
    return ", and ".join(parts)


def post(monday: dt.date) -> str:
    saturday = monday + dt.timedelta(days=5)
    letter = letter_for(monday)
    open_now = [(name, days) for name, week, days in SCHEDULED if week == letter]
    shut = [date for date in CLOSED if monday <= date <= saturday]

    lines = [f"📍 This week, {span(monday)}:", ""]
    if open_now:
        lines += [f"• {name} — {days}" for name, days in open_now]
    else:
        lines.append("• By appointment only this week.")
    lines += [
        "",
        "Open by appointment any week: " + ", ".join(BY_APPOINTMENT) + ".",
        "",
        "Consultation, medical acupuncture and rehabilitation, with Dr. Inciong.",
        "",
        f"To ask for a slot, use the form on our site: {BOOKING_URL}",
        "It takes a minute and it reaches the front desk, not a robot — a person",
        "replies with the openings and confirms your time. Nothing is booked until",
        "you say yes.",
    ]
    if shut:
        lines += ["", f"Closed this week: {say_dates(shut)}."]
    lines += ["", "For emergencies, go to the nearest emergency room or call 911."]
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--next", action="store_true", help="next week instead of this one")
    parser.add_argument("--week", metavar="YYYY-MM-DD", help="any date in the week you want")
    parser.add_argument("--weeks", type=int, default=1, metavar="N",
                        help="print N consecutive weeks (default 1)")
    args = parser.parse_args()

    start = dt.date.fromisoformat(args.week) if args.week else dt.date.today()
    monday = monday_of(start)
    if args.next:
        monday += dt.timedelta(days=7)

    for index in range(max(1, args.weeks)):
        week = monday + dt.timedelta(days=7 * index)
        if index:
            print("\n" + "—" * 64 + "\n")
        print(f"# week of Monday {week:%d %B %Y} — week {letter_for(week)}\n")
        print(post(week))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
