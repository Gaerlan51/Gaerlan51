/* Clinic prototype — the only behaviour on these pages.

   Four small things, each guarded so one page can load this file and use none
   of it: the password reveal, the booking screen's two request paths, the
   message queue's preview, and the enquiry composer.

   The sign-in form never reads the password field and says so on the page. The
   enquiry form sends only once a real endpoint is filled in, and says which of
   the two it is doing — because a form that looks like it works and doesn't is
   worse than one that admits it. */
(function () {
  "use strict";

  /* --- the rotation ------------------------------------------------------- */
  /* The clinic alternates whole weeks between two cities, so every page that
     claims to know what "this week" is has to work it out rather than carry a
     date someone typed. One anchor drives all of it: a Monday known to be a
     Las Pinas week. Parity from there gives every other week, forwards and
     back, and the pages fill themselves from data attributes.

     This assumes the alternation never breaks. Close for a holiday, or sit two
     weeks in one city, and the parity is wrong from that point on — move the
     anchor to the first Monday of the new pattern and it is right again. */
  var ANCHOR = { y: 2026, m: 8, d: 7 };            // Mon 7 Sep 2026 — fortnight A
  var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var SHORT_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July",
                "August", "September", "October", "November", "December"];
  var SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  /* --- where the clinic is, week by week ---------------------------------- */
  /* assets/schedule.js is the front desk's file: the places, their days and
     hours, the holidays, and any week that does not follow the cadence. It is
     read, never written. Nothing here assumes two cities or one city a week —
     a week is whichever places run in it, which is how the clinic actually
     works. A page that loads without the file shows no sessions rather than
     inventing some. */
  var SCHEDULE = window.CLINIC_SCHEDULE || {};
  var PLACES = (SCHEDULE.places || []).filter(function (place) { return place && place.name; });

  function pad(n) { return (n < 10 ? "0" : "") + n; }

  function ymd(date) {
    return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
  }

  /* Strict, and local: a typo is dropped rather than shifting the calendar by a
     day or a month. Date.parse would read "2026-13-40" and happily roll it on. */
  function parseYmd(text) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text || "").trim());
    if (!m) return null;
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    return d.getFullYear() === +m[1] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[3] ? d : null;
  }

  var closedDays = {};                             // "YYYY-MM-DD" -> note
  (SCHEDULE.closed || []).forEach(function (entry) {
    var date = parseYmd(entry && entry.date);
    if (date) closedDays[ymd(date)] = (entry.note || "").toString().trim();
  });

  var weekOverrides = {};                          // Monday "YYYY-MM-DD" -> {shorts, note}
  (SCHEDULE.weeks || []).forEach(function (entry) {
    var monday = parseYmd(entry && entry.monday);
    if (!monday || monday.getDay() !== 1) return;  // only a real Monday names a week
    var shorts = (entry.places || []).map(function (s) { return String(s).trim().toLowerCase(); });
    weekOverrides[ymd(monday)] = { shorts: shorts, note: (entry.note || "").toString().trim() };
  });

  function mondayOf(date) {
    var d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d;
  }

  function addWeeks(monday, n) {
    var d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate());
    d.setDate(d.getDate() + n * 7);
    return d;
  }

  function addDays(date, n) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
  }

  /* Date-only UTC arithmetic, so a daylight-saving boundary can never shift a
     week by one and move every session on the page. */
  function weekIndex(monday) {
    var a = Date.UTC(ANCHOR.y, ANCHOR.m, ANCHOR.d);
    var m = Date.UTC(monday.getFullYear(), monday.getMonth(), monday.getDate());
    return Math.round((m - a) / 604800000);
  }

  function fortnightOf(monday) {
    return ((weekIndex(monday) % 2) + 2) % 2 === 0 ? "A" : "B";
  }

  function byAppointment(place) { return place.every === "appointment"; }

  /* Does this place run in this week, before any override? */
  function runsByCadence(place, monday) {
    if (byAppointment(place)) return false;
    if (place.every === "other") return fortnightOf(monday) === (place.weeks === "B" ? "B" : "A");
    return true;
  }

  function scheduled() { return PLACES.filter(function (p) { return !byAppointment(p); }); }

  /* The places holding sessions in a week: the front desk's list if they set
     one for that week, the cadence otherwise. Appointment-only places are not
     in it — they have no fixed days to be in or out of. */
  function placesInWeek(monday) {
    var override = weekOverrides[ymd(monday)];
    if (override) {
      return scheduled().filter(function (place) {
        return override.shorts.indexOf(String(place.short || place.name).toLowerCase()) !== -1;
      });
    }
    return scheduled().filter(function (place) { return runsByCadence(place, monday); });
  }

  function weekNote(monday) {
    var override = weekOverrides[ymd(monday)];
    return override ? override.note : "";
  }

  /* Why this day has no clinic, or null when it has one. */
  function closureOn(date) {
    var note = closedDays[ymd(date)];
    if (note !== undefined) return note || "Closed";
    var monday = mondayOf(date);
    var override = weekOverrides[ymd(monday)];
    if (override && !placesInWeek(monday).length) return override.note || "No clinic that week";
    return null;
  }

  /* Every session on a day, in time order: { place, from, to }. A session
     marked every: "week" runs even in its place's off week, unless the front
     desk named the places for that week, which means exactly what it says. */
  function sessionsOn(date) {
    if (closureOn(date)) return [];
    var monday = mondayOf(date);
    var running = placesInWeek(monday);
    var named = !!weekOverrides[ymd(monday)];
    var want = SHORT_DAYS[date.getDay()].toLowerCase();
    var out = [];
    scheduled().forEach(function (place) {
      var runs = running.indexOf(place) !== -1;
      (place.sessions || []).forEach(function (session) {
        if (String(session.day).slice(0, 3).toLowerCase() !== want) return;
        if (!runs && !(session.every === "week" && !named)) return;
        out.push({ place: place, from: session.from, to: session.to });
      });
    });
    return out.sort(function (a, b) { return String(a.from) < String(b.from) ? -1 : 1; });
  }

  function hours(session) { return session.from + "\u2013" + session.to; }

  /* What to call a week: the towns it runs in where they are known, the places
     themselves where they are not. */
  function weekLabel(monday) {
    var places = placesInWeek(monday);
    if (!places.length) return "No clinic";
    /* Towns when every place in the week has one, the places themselves
       otherwise — a half-filled list would read as though the clinic were in
       a town called UPHD. */
    var named = places.filter(function (place) { return (place.city || "").trim(); });
    var labels = [];
    places.forEach(function (place) {
      var label = named.length === places.length ? place.city.trim() : (place.short || place.name);
      if (labels.indexOf(label) === -1) labels.push(label);
    });
    return labels.join(" \u00b7 ");
  }

  function rangeOf(monday) {
    var sat = addDays(monday, 5);
    var tail = "Sat " + sat.getDate() + " " + SHORT[sat.getMonth()];
    return monday.getMonth() === sat.getMonth()
      ? "Mon " + monday.getDate() + " \u2013 " + tail
      : "Mon " + monday.getDate() + " " + SHORT[monday.getMonth()] + " \u2013 " + tail;
  }

  function longDate(date) {
    return DAYS[date.getDay()] + ", " + date.getDate() + " " + MONTHS[date.getMonth()];
  }

  function fill(selector, text) {
    Array.prototype.forEach.call(document.querySelectorAll(selector), function (el) {
      el.textContent = text;
    });
  }

  function row(className, left, right) {
    var el = document.createElement("div");
    el.className = className;
    var k = document.createElement("span");
    k.className = "appt__t appt__t--wide";
    k.textContent = left;
    var b = document.createElement("span");
    b.className = "appt__b";
    b.textContent = right;
    el.appendChild(k);
    el.appendChild(b);
    return el;
  }

  (function rotation() {
    var now = new Date();
    var thisWeek = mondayOf(now);
    var nextWeek = addWeeks(thisWeek, 1);
    var shutToday = closureOn(now);
    var todays = sessionsOn(now);

    fill("[data-rota-city='now']", weekLabel(thisWeek));
    fill("[data-rota-when='now']", rangeOf(thisWeek));
    fill("[data-rota-city='next']", weekLabel(nextWeek));
    fill("[data-rota-when='next']", rangeOf(nextWeek));
    fill("[data-rota-heading]", placesInWeek(thisWeek).length
      ? "This week in " + weekLabel(thisWeek)
      : "No clinic this week");
    fill("[data-rota-next-label]", "Next week \u00b7 " + weekLabel(nextWeek));
    fill("[data-today-line]", shutToday
      ? longDate(now) + " \u00b7 " + shutToday + " \u00b7 no clinic today"
      : longDate(now) + " \u00b7 " + (todays.length
          ? todays.map(function (s) { return (s.place.short || s.place.name) + " " + hours(s); }).join(" \u00b7 ")
          : "no sessions today"));

    // the day card on the public page: the next day with a session on it
    var ahead = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var next = null;
    for (var hop = 0; hop < 120 && !next; hop++) {
      var found = sessionsOn(ahead);
      if (found.length) next = { date: ahead, session: found[0] };
      else ahead = addDays(ahead, 1);
    }
    if (next) {
      fill("[data-hero-day]", longDate(next.date));
      fill("[data-hero-city]", (next.session.place.short || next.session.place.name) + " \u00b7 " + hours(next.session));
    }

    var list = document.querySelector("[data-weeks]");
    if (list) {
      list.textContent = "";
      for (var i = 0; i < 6; i++) {
        var monday = addWeeks(thisWeek, i);
        var places = placesInWeek(monday);
        var card = document.createElement("div");
        card.className = "week" + (i === 0 ? " week--now" : "") + (places.length ? "" : " week--shut");
        var when = document.createElement("div");
        when.className = "week__k";
        when.textContent = rangeOf(monday);
        var where = document.createElement("div");
        where.className = "week__c";
        where.textContent = places.length
          ? places.map(function (p) { return p.short || p.name; }).join(", ")
          : "Closed";
        card.appendChild(when);
        card.appendChild(where);
        var note = weekNote(monday);
        if (note) {
          var why = document.createElement("div");
          why.className = "week__n";
          why.textContent = note;
          card.appendChild(why);
        }
        list.appendChild(card);
      }
    }

    /* The week the front desk is working: every session, day by day. */
    var week = document.querySelector("[data-week-sessions]");
    if (week) {
      week.textContent = "";
      var any = 0;
      for (var d = 0; d < 6; d++) {                 // Monday to Saturday
        var day = addDays(thisWeek, d);
        var shut = closureOn(day);
        var on = sessionsOn(day);
        if (shut) {
          week.appendChild(row("appt", SHORT_DAYS[day.getDay()] + " " + day.getDate() + " " + SHORT[day.getMonth()], shut));
          any++;
        } else {
          on.forEach(function (session) {
            week.appendChild(row("appt" + (ymd(day) === ymd(now) ? " appt--now" : ""),
              SHORT_DAYS[day.getDay()] + " " + day.getDate() + " " + SHORT[day.getMonth()],
              session.place.name + " \u00b7 " + hours(session)));
            any++;
          });
        }
      }
      if (!any) {
        var none = document.createElement("p");
        none.className = "panel__hint";
        none.textContent = "No sessions this week.";
        week.appendChild(none);
      }
    }

    /* The places themselves, for anyone checking what the file says. */
    var places = document.querySelector("[data-places]");
    if (places) {
      places.textContent = "";
      PLACES.forEach(function (place) {
        var when = byAppointment(place)
          ? "By appointment"
          : (place.every === "other" ? "Every other week (" + (place.weeks === "B" ? "B" : "A") + ") \u00b7 " : "Every week \u00b7 ")
            + (place.sessions || []).map(function (s) { return s.day + " " + hours(s); }).join(", ");
        places.appendChild(row("appt", place.short || place.name, place.name + " \u2014 " + when));
      });
    }

    /* The closures the front desk should have in mind: the next eight weeks, a
       shut week as one line and a shut day as its own. Sundays never appear —
       the clinic week is Monday to Saturday. */
    var shutList = document.querySelector("[data-closures]");
    if (shutList) {
      shutList.textContent = "";
      var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      var found2 = 0;
      for (var w = 0; w < 8; w++) {
        var monday2 = addWeeks(thisWeek, w);
        if (!placesInWeek(monday2).length) {
          shutList.appendChild(row("appt", rangeOf(monday2), weekNote(monday2) || "No clinic that week"));
          found2++;
          continue;
        }
        for (var dd = 0; dd < 6; dd++) {
          var day2 = addDays(monday2, dd);
          if (day2 < today) continue;
          var why2 = closedDays[ymd(day2)];
          if (why2 !== undefined) {
            shutList.appendChild(row("appt",
              SHORT_DAYS[day2.getDay()] + " " + day2.getDate() + " " + SHORT[day2.getMonth()],
              why2 || "Closed"));
            found2++;
          }
        }
      }
      if (!found2) {
        var none2 = document.createElement("p");
        none2.className = "panel__hint";
        none2.textContent = "No closures in the next eight weeks.";
        shutList.appendChild(none2);
      }
    }
  })();

  /* --- password reveal ---------------------------------------------------- */
  var pw = document.querySelector("[data-pw-toggle]");
  if (pw) {
    var input = document.getElementById(pw.getAttribute("data-pw-toggle"));
    pw.addEventListener("click", function () {
      var shown = input.type === "text";
      input.type = shown ? "password" : "text";
      pw.setAttribute("aria-label", shown ? "Show password" : "Hide password");
      pw.querySelector("[data-icon-show]").hidden = !shown;
      pw.querySelector("[data-icon-hide]").hidden = shown;
      input.focus();
    });
  }

  /* --- generic single-select group ---------------------------------------- */
  /* Every picker on these screens is the same widget: buttons in a group, one
     selected, optional panels revealed by name. */
  function group(root, attr, onPick) {
    var buttons = Array.prototype.slice.call(root.querySelectorAll("[" + attr + "]"));
    if (!buttons.length) return;

    function select(value) {
      buttons.forEach(function (b) {
        var on = b.getAttribute(attr) === value;
        b.setAttribute(b.hasAttribute("role") ? "aria-selected" : "aria-pressed", on ? "true" : "false");
      });
      if (onPick) onPick(value);
    }

    buttons.forEach(function (b) {
      b.addEventListener("click", function () { select(b.getAttribute(attr)); });
    });

    var initial = root.querySelector("[" + attr + "][aria-selected='true'], [" + attr + "][aria-pressed='true']");
    select(initial ? initial.getAttribute(attr) : buttons[0].getAttribute(attr));
  }

  function showOnly(name, value) {
    Array.prototype.forEach.call(document.querySelectorAll("[data-" + name + "]"), function (el) {
      el.hidden = el.getAttribute("data-" + name) !== value;
    });
  }

  /* --- bookings: the routine path and the escalated one ------------------- */
  var requests = document.querySelector("[data-requests]");
  if (requests) {
    group(requests, "data-request", function (value) { showOnly("request-panel", value); });
  }

  var slots = document.querySelector("[data-slots]");
  if (slots) {
    var chosen = document.getElementById("chosen-slot");
    group(slots, "data-slot", function (value) {
      var btn = slots.querySelector("[data-slot='" + value + "']");
      if (chosen && btn) chosen.textContent = btn.getAttribute("data-summary");
    });
  }

  /* --- messages: queue row picks the preview ------------------------------ */
  var queue = document.querySelector("[data-queue]");
  if (queue) {
    group(queue, "data-message", function (value) { showOnly("message-panel", value); });
  }

  /* --- enquiry form ------------------------------------------------------- */
  /* Two modes, decided by whether the form's action is still a placeholder.

     Unconfigured: the form composes a labelled block the visitor copies and
     sends themselves, and says plainly that it does not send. Configured with
     a relay endpoint (Formspree, Web3Forms, Getform — anything that accepts a
     POSTed FormData and emails it on): it posts and confirms inline.

     A failed post falls back to the copy block rather than losing what they
     typed. Nothing here books an appointment — it puts a request in front of a
     person, which is the whole design. */
  var form = document.getElementById("enquiry");
  var readout = document.getElementById("readout");
  if (form && readout) {
    var block = document.getElementById("readout-text");
    var copy = document.getElementById("copy");
    var lead = document.getElementById("readout-lead");
    var action = form.getAttribute("action") || "";
    var configured = action && action.indexOf("[") === -1;
    var LABELS = [
      ["name", "Name"],
      ["mobile", "Mobile"],
      ["city", "Clinic"],
      ["service", "For"],
      ["when", "Preferred"],
      ["note", "Notes"]
    ];

    function compose(data) {
      return LABELS.map(function (pair) {
        var value = (data.get(pair[0]) || "").toString().trim();
        return value ? pair[1] + ": " + value : null;
      }).filter(Boolean).join("\n");
    }

    function show(leadText, bodyText, showCopy) {
      if (lead) lead.textContent = leadText;
      block.textContent = bodyText;
      block.hidden = !bodyText;
      if (copy) copy.hidden = !showCopy;
      readout.hidden = false;
      readout.scrollIntoView({ block: "nearest" });
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var data = new FormData(form);

      if ((data.get("website") || "").toString()) return;   // honeypot

      var name = (data.get("name") || "").toString().trim();
      var mobile = (data.get("mobile") || "").toString().trim();
      if (!name || !mobile) {
        show("We need a name and a mobile number to reply to.", "", false);
        return;
      }

      var text = compose(data);

      if (!configured) {
        show("This form does not send yet. Copy the block below and send it to the clinic \u2014 the labels are the ones the front desk expects.", text, true);
        return;
      }

      var button = form.querySelector('button[type="submit"]');
      if (button) { button.disabled = true; button.textContent = "Sending\u2026"; }

      fetch(action, { method: "POST", body: data, headers: { Accept: "application/json" } })
        .then(function (response) {
          if (!response.ok) throw new Error(response.status);
          form.reset();
          show("Salamat po \u2014 your request is with the front desk. You will get a reply with open slots and the city for that week. Nothing is booked until you confirm.", "", false);
        })
        .catch(function () {
          show("That did not send \u2014 sorry po. Copy the block below and send it to the clinic instead, and nothing you typed is lost.", text, true);
        })
        .then(function () {
          if (button) { button.disabled = false; button.textContent = "Send my request"; }
        });
    });

    if (copy) {
      copy.addEventListener("click", function () {
        if (!navigator.clipboard) return;
        navigator.clipboard.writeText(block.textContent).then(function () {
          copy.textContent = "Copied";
          setTimeout(function () { copy.textContent = "Copy"; }, 2000);
        });
      });
    }
  }

  /* --- clinic days: the editor for assets/schedule.js --------------------- */
  /* The prototype has nowhere to save to, so this screen does the next honest
     thing: you set the weeks and the closed days here, and it writes the file
     out for you to paste into assets/schedule.js. It says so on the page. A
     screen that looked like it saved would show the front desk a holiday no
     patient ever sees. */
  var editor = document.querySelector("[data-schedule-editor]");
  if (editor) {
    var weekRows = editor.querySelector("[data-schedule-weeks]");
    var closedRows = editor.querySelector("[data-schedule-closed]");
    var addClosed = editor.querySelector("[data-schedule-add]");
    var out = editor.querySelector("[data-schedule-out]");
    var copyFile = editor.querySelector("[data-schedule-copy]");
    var WEEKS_SHOWN = 10;

    var days = Object.keys(closedDays).sort().map(function (date) {
      return { date: date, note: closedDays[date] };
    });

    function quote(text) {
      return '"' + String(text).replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"';
    }

    function placeOut(place) {
      var bits = ["name: " + quote(place.name), "short: " + quote(place.short || place.name),
                  "city: " + quote(place.city || ""), "every: " + quote(place.every || "week")];
      if (place.every === "other") bits.push("weeks: " + quote(place.weeks === "B" ? "B" : "A"));
      var sessions = (place.sessions || []).map(function (s) {
        return "{ day: " + quote(s.day) + ", from: " + quote(s.from) + ", to: " + quote(s.to)
          + (s.every ? ", every: " + quote(s.every) : "") + " }";
      });
      return "    { " + bits.join(", ") + ",\n      sessions: ["
        + (sessions.length ? "\n        " + sessions.join(",\n        ") + "\n      " : "") + "] },";
    }

    function compose() {
      var closedOut = days.filter(function (d) { return d.date; }).sort(function (a, b) {
        return a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
      }).map(function (d) {
        return "    { date: " + quote(d.date) + (d.note ? ", note: " + quote(d.note) : "") + " },";
      });

      var weeksOut = [];
      Array.prototype.forEach.call(weekRows.querySelectorAll("[data-week-monday]"), function (rowEl) {
        var monday = parseYmd(rowEl.getAttribute("data-week-monday"));
        var picked = Array.prototype.filter.call(rowEl.querySelectorAll("[data-place]"), function (b) {
          return b.getAttribute("aria-pressed") === "true";
        }).map(function (b) { return b.getAttribute("data-place"); });
        var cadence = placesInWeek(monday).map(function (p) { return p.short || p.name; });
        var changed = picked.length !== cadence.length || picked.some(function (short, i) { return short !== cadence[i]; });
        var note = rowEl.querySelector("input").value.trim();
        if (!changed && !note) return;
        weeksOut.push("    { monday: " + quote(ymd(monday)) + ", places: ["
          + picked.map(quote).join(", ") + "]" + (note ? ", note: " + quote(note) : "") + " },");
      });

      out.textContent = "window.CLINIC_SCHEDULE = {\n\n  places: [\n"
        + PLACES.map(placeOut).join("\n") + "\n  ],\n\n  closed: [\n"
        + (closedOut.length ? closedOut.join("\n") + "\n" : "")
        + "  ],\n\n  weeks: [\n"
        + (weeksOut.length ? weeksOut.join("\n") + "\n" : "")
        + "  ]\n\n};\n";
    }

    function drawClosed() {
      closedRows.textContent = "";
      days.forEach(function (entry, index) {
        var rowEl = document.createElement("div");
        rowEl.className = "editrow";

        var when = document.createElement("input");
        when.type = "date";
        when.value = entry.date;
        when.setAttribute("aria-label", "Closed date");
        when.addEventListener("change", function () { entry.date = when.value; compose(); });

        var why = document.createElement("input");
        why.type = "text";
        why.placeholder = "Reason \u2014 e.g. Christmas Day";
        why.value = entry.note || "";
        why.setAttribute("aria-label", "Reason");
        why.addEventListener("input", function () { entry.note = why.value; compose(); });

        var drop = document.createElement("button");
        drop.type = "button";
        drop.className = "btn btn--quiet";
        drop.textContent = "Remove";
        drop.addEventListener("click", function () {
          days.splice(index, 1);
          drawClosed();
          compose();
        });

        rowEl.appendChild(when);
        rowEl.appendChild(why);
        rowEl.appendChild(drop);
        closedRows.appendChild(rowEl);
      });
      if (!days.length) {
        var none = document.createElement("p");
        none.className = "panel__hint";
        none.textContent = "No closed days yet.";
        closedRows.appendChild(none);
      }
    }

    /* One row per week, one toggle per place. The toggles start on whatever
       the cadence says, so a week nobody touches writes nothing to the file. */
    function drawWeeks() {
      var start = mondayOf(new Date());
      weekRows.textContent = "";
      for (var i = 0; i < WEEKS_SHOWN; i++) {
        var monday = addWeeks(start, i);
        var running = placesInWeek(monday);
        var override = weekOverrides[ymd(monday)];

        var rowEl = document.createElement("div");
        rowEl.className = "editrow";
        rowEl.setAttribute("data-week-monday", ymd(monday));

        var when = document.createElement("span");
        when.className = "editrow__k";
        when.textContent = rangeOf(monday);
        rowEl.appendChild(when);

        var picks = document.createElement("span");
        picks.className = "editrow__picks";
        scheduled().forEach(function (place) {
          var short = place.short || place.name;
          var toggle = document.createElement("button");
          toggle.type = "button";
          toggle.className = "tag tag--toggle";
          toggle.setAttribute("data-place", short);
          toggle.setAttribute("aria-pressed", running.indexOf(place) !== -1 ? "true" : "false");
          toggle.textContent = short;
          toggle.addEventListener("click", function () {
            toggle.setAttribute("aria-pressed", toggle.getAttribute("aria-pressed") === "true" ? "false" : "true");
            compose();
          });
          picks.appendChild(toggle);
        });
        rowEl.appendChild(picks);

        var note = document.createElement("input");
        note.type = "text";
        note.placeholder = "Why \u2014 shown to patients";
        note.value = override ? override.note : "";
        note.setAttribute("aria-label", "Why");
        note.addEventListener("input", compose);
        rowEl.appendChild(note);

        weekRows.appendChild(rowEl);
      }
    }

    if (addClosed) {
      addClosed.addEventListener("click", function () {
        days.push({ date: "", note: "" });
        drawClosed();
        compose();
      });
    }

    if (copyFile) {
      copyFile.addEventListener("click", function () {
        if (!navigator.clipboard) return;
        navigator.clipboard.writeText(out.textContent).then(function () {
          copyFile.textContent = "Copied";
          setTimeout(function () { copyFile.textContent = "Copy the file"; }, 2000);
        });
      });
    }

    drawWeeks();
    drawClosed();
    compose();
  }
})();
