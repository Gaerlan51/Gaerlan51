#!/usr/bin/env python3
"""Assemble the publishable site: everything in web/ except the staff screens.

`web/` holds two things at once — the patient-facing clinic page, which is
meant to be read by anyone, and a set of staff-facing prototypes carrying
invented patient names and notes, which is not. `robots.txt` and the `noindex`
tags keep the second set out of search results, but that is search hygiene, not
access control: anyone with the URL can still read a fake chart on the clinic's
own domain, and a fake chart there would be read as real.

So the public build simply does not contain them. This is the Cloudflare Pages
build command; its output directory is `public`.

    python3 scripts/build-public.py          # -> public/
    python3 scripts/build-public.py --check  # fail if anything excluded leaks

The staff prototypes stay in the repository and still work when opened from a
checkout. When they become real screens behind Cloudflare Access, take them off
the list below — one line each, and nothing else changes.
"""

from __future__ import annotations

import argparse
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WEB = ROOT / "web"
OUT = ROOT / "public"

# Not published. Every one of these is either a sign-in screen that checks no
# password or a staff prototype holding invented patient data.
EXCLUDE = {
    "login.html",
    "clinic/login.html",
    "clinic/today.html",
    "clinic/bookings.html",
    "clinic/messages.html",
    "clinic/records.html",
    "clinic/certificate.html",
    "clinic/patient-sms.html",
}

# Build artefacts of the other script; never part of the deploy.
EXCLUDE_DIRS = {"dist"}


def sources() -> list[Path]:
    out = []
    for path in sorted(WEB.rglob("*")):
        if not path.is_file():
            continue
        rel = path.relative_to(WEB)
        if rel.parts[0] in EXCLUDE_DIRS:
            continue
        if rel.as_posix() in EXCLUDE:
            continue
        out.append(rel)
    return out


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true",
                        help="verify an existing public/ holds nothing excluded")
    args = parser.parse_args()

    if args.check:
        leaked = [name for name in EXCLUDE if (OUT / name).exists()]
        if leaked:
            print("excluded pages found in the build:", ", ".join(sorted(leaked)),
                  file=sys.stderr)
            return 1
        print(f"public/ is clean — {len(list(OUT.rglob('*')))} entries, none excluded")
        return 0

    missing = [name for name in EXCLUDE if not (WEB / name).exists()]
    if missing:
        # A renamed or deleted staff page must not pass silently: the list is
        # the only thing standing between those pages and the public site.
        print("exclusion list is stale, these do not exist:", ", ".join(sorted(missing)),
              file=sys.stderr)
        return 1

    if OUT.exists():
        shutil.rmtree(OUT)
    for rel in sources():
        target = OUT / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(WEB / rel, target)

    print(f"public/ built — {len(sources())} files, {len(EXCLUDE)} pages withheld")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
