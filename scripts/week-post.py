#!/usr/bin/env python3
"""Print the week's Facebook post, with the city worked out rather than typed.

The clinic alternates whole weeks between Las Piñas and Cagayan de Oro, and the
website computes which city a week belongs to from one anchor Monday. A post
typed by hand every Monday is the one place that rotation can go wrong, so this
prints it instead.

    python3 scripts/week-post.py              # this week
    python3 scripts/week-post.py --next       # next week
    python3 scripts/week-post.py --week 2027-02-15
    python3 scripts/week-post.py --weeks 4    # the next four, to schedule ahead

The anchor and the city order are the same ones in web/clinic/assets/clinic.js.
If the alternation ever breaks — a holiday week, or two weeks in one city —
move the anchor in both places to the first Monday of the new pattern.
"""

from __future__ import annotations

import argparse
import datetime as dt

ANCHOR = dt.date(2026, 9, 7)          # a Monday known to be a Las Piñas week
CITIES = ["Las Piñas", "Cagayan de Oro"]

BOOKING_URL = "[BOOKING URL]"         # e.g. https://drinciongclinic.ph/clinic/#enquire

# Each city runs on its own days. Fill these in and every post follows; the
# same two strings live in web/clinic/assets/clinic.js as CLINIC_DAYS.
CLINIC_DAYS = {
    "Las Piñas": "[LAS PIÑAS CLINIC DAYS]",
    "Cagayan de Oro": "[CDO CLINIC DAYS]",
}


def monday_of(day: dt.date) -> dt.date:
    return day - dt.timedelta(days=day.weekday())


def city_for(monday: dt.date) -> str:
    weeks = (monday - ANCHOR).days // 7
    return CITIES[weeks % len(CITIES)]


def span(monday: dt.date) -> str:
    """Monday to Saturday, written the way a person reads it."""
    saturday = monday + dt.timedelta(days=5)
    if monday.month == saturday.month:
        return f"{monday.day}–{saturday.day} {monday:%B}"
    return f"{monday.day} {monday:%B} – {saturday.day} {saturday:%B}"


def post(monday: dt.date) -> str:
    city = city_for(monday)
    other = CITIES[1] if city == CITIES[0] else CITIES[0]
    return "\n".join([
        f"📍 This week we are in {city} — {span(monday)}. Clinic days: {CLINIC_DAYS[city]}.",
        "",
        "Consultation, medical acupuncture and rehabilitation, with Dr. Inciong.",
        "",
        f"To ask for a slot, use the form on our site: {BOOKING_URL}",
        "It takes a minute and it reaches the front desk, not a robot — a person",
        "replies with the openings and confirms your time. Nothing is booked until",
        "you say yes.",
        "",
        f"Next week we are in {other}. If this week does not suit you, ask anyway and",
        "we will offer the nearest week we are in your city.",
        "",
        "For emergencies, go to the nearest emergency room or call 911.",
    ])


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
        print(f"# week of Monday {week:%d %B %Y} — {city_for(week)}\n")
        print(post(week))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
