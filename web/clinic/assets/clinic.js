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
  var ANCHOR = { y: 2026, m: 8, d: 7 };            // Mon 7 Sep 2026, Las Pinas
  var CITIES = ["Las Pi\u00f1as", "Cagayan de Oro"];
  var SHUT = "Closed";
  var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July",
                "August", "September", "October", "November", "December"];
  var SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  /* --- the exceptions ------------------------------------------------------ */
  /* assets/schedule.js is the front desk's file: holidays and the odd week that
     does not follow the alternation. It is read, never written, and a page that
     loads without it simply has no exceptions. Everything below treats "closed"
     as a real state rather than a city, so a shut day shows no slots and no
     city anywhere, instead of quietly advertising the rotation's answer. */
  var SCHEDULE = window.CLINIC_SCHEDULE || {};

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

  function cityNamed(text) {
    var want = String(text || "").trim().toLowerCase();
    if (want === "closed") return null;
    for (var i = 0; i < CITIES.length; i++) {
      if (CITIES[i].toLowerCase() === want) return CITIES[i];
    }
    return undefined;                              // not a city and not "Closed"
  }

  var closedDays = {};                             // "YYYY-MM-DD" -> note
  (SCHEDULE.closed || []).forEach(function (entry) {
    var date = parseYmd(entry && entry.date);
    if (date) closedDays[ymd(date)] = (entry.note || "").toString().trim();
  });

  var weekPlans = {};                              // Monday "YYYY-MM-DD" -> plan
  (SCHEDULE.weeks || []).forEach(function (entry) {
    var monday = parseYmd(entry && entry.monday);
    if (!monday || monday.getDay() !== 1) return;  // only a real Monday names a week
    var city = cityNamed(entry.city);
    if (city === undefined) return;
    weekPlans[ymd(monday)] = { city: city, note: (entry.note || "").toString().trim() };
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

  /* Date-only UTC arithmetic, so a daylight-saving boundary can never shift a
     week by one and flip every city on the page. */
  function weekIndex(monday) {
    var a = Date.UTC(ANCHOR.y, ANCHOR.m, ANCHOR.d);
    var m = Date.UTC(monday.getFullYear(), monday.getMonth(), monday.getDate());
    return Math.round((m - a) / 604800000);
  }

  /* The week as the pages see it: an override if the front desk set one, the
     alternation otherwise. city is null for a week with no clinic at all. */
  function weekPlan(monday) {
    var plan = weekPlans[ymd(monday)];
    if (plan) return { city: plan.city, note: plan.note, overridden: true };
    return { city: CITIES[((weekIndex(monday) % 2) + 2) % 2], note: "", overridden: false };
  }

  function cityOf(monday) { return weekPlan(monday).city; }

  function cityLabel(monday) { return cityOf(monday) || SHUT; }

  /* Why this day has no clinic, or null when it has one. A day inside a closed
     week is closed whether or not anyone listed the day itself. */
  function closureOn(date) {
    var plan = weekPlan(mondayOf(date));
    if (!plan.city) return plan.note || "No clinic that week";
    var note = closedDays[ymd(date)];
    return note === undefined ? null : (note || "Closed");
  }

  function rangeOf(monday) {
    var sat = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 5);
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

  (function rotation() {
    var now = new Date();
    var thisWeek = mondayOf(now);
    var nextWeek = addWeeks(thisWeek, 1);
    var shutToday = closureOn(now);

    fill("[data-rota-city='now']", cityLabel(thisWeek));
    fill("[data-rota-when='now']", rangeOf(thisWeek));
    fill("[data-rota-city='next']", cityLabel(nextWeek));
    fill("[data-rota-when='next']", rangeOf(nextWeek));
    fill("[data-rota-heading]", cityOf(thisWeek)
      ? "This week in " + cityOf(thisWeek)
      : "No clinic this week");
    fill("[data-rota-next-label]", "Next week \u00b7 " + cityLabel(nextWeek));
    fill("[data-today-line]", shutToday
      ? longDate(now) + " \u00b7 " + shutToday + " \u00b7 no clinic today"
      : longDate(now) + " \u00b7 " + cityOf(thisWeek) + " week \u00b7 clinic opens 09:00");

    // the marketing day card: the next Thursday the clinic is actually open
    var thursday = new Date(thisWeek.getFullYear(), thisWeek.getMonth(), thisWeek.getDate() + 3);
    for (var hop = 0; hop < 26 && (thursday < now || closureOn(thursday)); hop++) {
      thursday = new Date(thursday.getFullYear(), thursday.getMonth(), thursday.getDate() + 7);
    }
    fill("[data-hero-day]", DAYS[thursday.getDay()] + ", " + thursday.getDate() + " " + MONTHS[thursday.getMonth()]);
    fill("[data-hero-city]", cityLabel(mondayOf(thursday)) + " \u00b7 2 left");

    var list = document.querySelector("[data-weeks]");
    if (list) {
      list.textContent = "";
      for (var i = 0; i < 6; i++) {
        var monday = addWeeks(thisWeek, i);
        var plan = weekPlan(monday);
        var card = document.createElement("div");
        card.className = "week" + (i === 0 ? " week--now" : "")
          + (plan.city === CITIES[1] ? " week--cdo" : "")
          + (plan.city ? "" : " week--shut");
        var when = document.createElement("div");
        when.className = "week__k";
        when.textContent = rangeOf(monday);
        var where = document.createElement("div");
        where.className = "week__c";
        where.textContent = plan.city || SHUT;
        card.appendChild(when);
        card.appendChild(where);
        if (plan.note) {
          var why = document.createElement("div");
          why.className = "week__n";
          why.textContent = plan.note;
          card.appendChild(why);
        }
        list.appendChild(card);
      }
    }

    /* The closures the front desk should have in mind: the next eight weeks,
       a shut week as one line and a shut day as its own. Sundays never appear
       — the clinic week is Monday to Saturday, so a closed Sunday is just a
       Sunday. */
    var shut = document.querySelector("[data-closures]");
    if (shut) {
      shut.textContent = "";
      var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      var found = 0;

      function closureRow(when, why) {
        var row = document.createElement("div");
        row.className = "appt";
        var k = document.createElement("span");
        k.className = "appt__t appt__t--wide";
        k.textContent = when;
        var b = document.createElement("span");
        b.className = "appt__b";
        b.textContent = why;
        row.appendChild(k);
        row.appendChild(b);
        shut.appendChild(row);
        found++;
      }

      for (var w = 0; w < 8; w++) {
        var monday = addWeeks(thisWeek, w);
        var plan = weekPlan(monday);
        if (!plan.city) {
          closureRow(rangeOf(monday), plan.note || "No clinic that week");
          continue;
        }
        for (var d = 0; d < 6; d++) {                 // Monday to Saturday
          var day = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + d);
          if (day < today) continue;
          var why = closedDays[ymd(day)];
          if (why !== undefined) {
            closureRow(DAYS[day.getDay()].slice(0, 3) + " " + day.getDate() + " " + SHORT[day.getMonth()],
              why || "Closed");
          }
        }
      }

      if (!found) {
        var none = document.createElement("p");
        none.className = "panel__hint";
        none.textContent = "No closures in the next eight weeks.";
        shut.appendChild(none);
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
     thing: you pick the weeks and the closed days here, and it writes the file
     out for you to paste into assets/schedule.js. It says so on the page. The
     alternative — a screen that looks like it saves and only remembers inside
     this browser — would show the front desk a holiday no patient ever sees. */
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

    function compose() {
      var closedOut = days.filter(function (d) { return d.date; }).sort(function (a, b) {
        return a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
      }).map(function (d) {
        return "    { date: " + quote(d.date) + (d.note ? ", note: " + quote(d.note) : "") + " },";
      });
      var weeksOut = [];
      Array.prototype.forEach.call(weekRows.querySelectorAll("[data-week-monday]"), function (row) {
        var pick = row.querySelector("select").value;
        if (pick === "rota") return;
        var note = row.querySelector("input").value.trim();
        weeksOut.push("    { monday: " + quote(row.getAttribute("data-week-monday"))
          + ", city: " + quote(pick) + (note ? ", note: " + quote(note) : "") + " },");
      });
      out.textContent = "window.CLINIC_SCHEDULE = {\n\n  closed: [\n"
        + (closedOut.length ? closedOut.join("\n") + "\n" : "")
        + "  ],\n\n  weeks: [\n"
        + (weeksOut.length ? weeksOut.join("\n") + "\n" : "")
        + "  ]\n\n};\n";
    }

    function drawClosed() {
      closedRows.textContent = "";
      days.forEach(function (entry, index) {
        var row = document.createElement("div");
        row.className = "editrow";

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

        row.appendChild(when);
        row.appendChild(why);
        row.appendChild(drop);
        closedRows.appendChild(row);
      });
      if (!days.length) {
        var none = document.createElement("p");
        none.className = "panel__hint";
        none.textContent = "No closed days yet.";
        closedRows.appendChild(none);
      }
    }

    function drawWeeks() {
      var start = mondayOf(new Date());
      weekRows.textContent = "";
      for (var i = 0; i < WEEKS_SHOWN; i++) {
        var monday = addWeeks(start, i);
        var key = ymd(monday);
        var plan = weekPlans[key];
        var rota = CITIES[((weekIndex(monday) % 2) + 2) % 2];

        var row = document.createElement("div");
        row.className = "editrow";
        row.setAttribute("data-week-monday", key);

        var when = document.createElement("span");
        when.className = "editrow__k";
        when.textContent = rangeOf(monday);

        var pick = document.createElement("select");
                pick.setAttribute("aria-label", "Clinic for " + rangeOf(monday));
        [["rota", "Rotation \u2014 " + rota], [CITIES[0], CITIES[0]], [CITIES[1], CITIES[1]], ["Closed", "Closed all week"]]
          .forEach(function (option) {
            var el = document.createElement("option");
            el.value = option[0];
            el.textContent = option[1];
            pick.appendChild(el);
          });
        pick.value = plan ? (plan.city || "Closed") : "rota";

        var note = document.createElement("input");
        note.type = "text";
                note.placeholder = "Why \u2014 shown to patients";
        note.value = plan ? plan.note : "";
        note.setAttribute("aria-label", "Why");

        pick.addEventListener("change", compose);
        note.addEventListener("input", compose);

        row.appendChild(when);
        row.appendChild(pick);
        row.appendChild(note);
        weekRows.appendChild(row);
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
