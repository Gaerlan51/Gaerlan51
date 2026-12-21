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

  var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July",
                "August", "September", "October", "November", "December"];
  var SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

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

  function cityOf(monday) {
    return CITIES[((weekIndex(monday) % 2) + 2) % 2];
  }

  function rangeOf(monday) {
    var sat = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 5);
    var tail = "Sat " + sat.getDate() + " " + SHORT[sat.getMonth()];
    return monday.getMonth() === sat.getMonth()
      ? "Mon " + monday.getDate() + " – " + tail
      : "Mon " + monday.getDate() + " " + SHORT[monday.getMonth()] + " – " + tail;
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

    fill("[data-rota-city='now']", cityOf(thisWeek));
    fill("[data-rota-when='now']", rangeOf(thisWeek));
    fill("[data-rota-city='next']", cityOf(nextWeek));
    fill("[data-rota-when='next']", rangeOf(nextWeek));
    fill("[data-rota-next-label]", "Next week · " + cityOf(nextWeek));
    fill("[data-today-line]",
      DAYS[now.getDay()] + ", " + now.getDate() + " " + MONTHS[now.getMonth()]
      + " · " + cityOf(thisWeek) + " week · clinic opens 09:00");

    // the marketing day card: the coming Thursday, in whichever city that is
    var thursday = new Date(thisWeek.getFullYear(), thisWeek.getMonth(), thisWeek.getDate() + 3);
    if (thursday < now) thursday = new Date(thursday.getFullYear(), thursday.getMonth(), thursday.getDate() + 7);
    fill("[data-hero-day]", DAYS[thursday.getDay()] + ", " + thursday.getDate() + " " + MONTHS[thursday.getMonth()]);
    /* The chip used to carry the city, and before that "2 left". With seven
       clinics it carries neither: the card is an example, and says so. */

    /* --- the weeks panel ---------------------------------------------------
       Seven clinics, four of them on alternating weeks. The clinics and their
       days are written once, on the options of the city picker, and this
       reads them from there.

       Each scheduled clinic carries data-week: "A" or "B", the two halves of
       the alternation, with week A anchored to the Monday in WEEK_A below.
       While any of them is still blank — nobody has told us which half it
       falls on — the panel shows the clinics and their days instead of a
       calendar, because a week card that guesses would send somebody 30 km to
       a closed department. Fill every data-week in and the calendar appears
       by itself. */
    /* Week A is the Luzon week — UPHD, LPCMC / City Med and Binakayan — and
       week B is Cagayan de Oro. Anchored to Monday 4 January 2027, which Bong
       confirmed as a Las Piñas week.

       WEEK_OVERRIDES is for the weeks the alternation does not describe. Over
       the holidays the clinic sat in Cagayan de Oro two weeks running, so the
       week of 21 December is B as well. Add a Monday here whenever a week
       breaks the pattern; it beats moving the anchor, which would silently
       rewrite every week after it. */
    var WEEK_A = { y: 2027, m: 0, d: 4 };          // Mon 4 Jan 2027, Luzon
    var WEEK_OVERRIDES = { "2026-12-21": "B" };

    /* Days every clinic is closed. Dates, not rules, because a holiday the
       clinic takes off is a decision rather than a calculation. Add to this
       list and the notice and the week cards both follow. */
    var CLOSED = ["2026-12-24", "2026-12-25", "2026-12-30", "2026-12-31", "2027-01-01"];

    function closedDates() {
      return CLOSED.map(function (text) {
        var bits = text.split("-");
        return new Date(+bits[0], +bits[1] - 1, +bits[2]);
      }).sort(function (a, b) { return a - b; });
    }

    function sayDates(dates) {
      /* "24, 25, 30 and 31 December \u00b7 1 January" \u2014 the month named once
         per run of dates in it, and "and" before the last of each run. */
      var runs = [];
      dates.forEach(function (date) {
        var last = runs[runs.length - 1];
        if (last && last.month === date.getMonth()) last.days.push(date.getDate());
        else runs.push({ month: date.getMonth(), days: [date.getDate()] });
      });
      return runs.map(function (run) {
        var days = run.days.length > 1
          ? run.days.slice(0, -1).join(", ") + " and " + run.days[run.days.length - 1]
          : run.days[0];
        return days + " " + MONTHS[run.month];
      }).join(", and ");
    }

    function weekLetter(monday) {
      var a = Date.UTC(WEEK_A.y, WEEK_A.m, WEEK_A.d);
      var m = Date.UTC(monday.getFullYear(), monday.getMonth(), monday.getDate());
      var key = monday.getFullYear() + "-"
        + ("0" + (monday.getMonth() + 1)).slice(-2) + "-"
        + ("0" + monday.getDate()).slice(-2);
      if (WEEK_OVERRIDES[key]) return WEEK_OVERRIDES[key];
      var weeks = Math.round((m - a) / 604800000);
      return ((weeks % 2) + 2) % 2 === 0 ? "A" : "B";
    }

    function scheduled() {
      var group = document.querySelector("#enq-city optgroup[label='Scheduled clinics']");
      if (!group) return [];
      return Array.prototype.map.call(group.querySelectorAll("option"), function (option) {
        return {
          name: option.textContent,
          days: option.getAttribute("data-days") || "",
          week: option.getAttribute("data-week") || ""
        };
      });
    }

    function card(title, body, now) {
      var el = document.createElement("div");
      el.className = "week" + (now ? " week--now" : "");
      var k = document.createElement("div");
      k.className = "week__c";
      k.textContent = title;
      var v = document.createElement("div");
      v.className = "week__k";
      v.textContent = body;
      el.appendChild(k);
      el.appendChild(v);
      return el;
    }

    var ahead = closedDates().filter(function (date) {
      return date >= new Date(now.getFullYear(), now.getMonth(), now.getDate());
    });
    var notice = document.querySelector("[data-closed-dates]");
    if (notice && ahead.length) {
      notice.textContent = "Every clinic is closed on " + sayDates(ahead)
        + ". A request sent on those days still reaches the front desk and is answered when the clinic reopens.";
      notice.hidden = false;
    }

    function appendByAppointment(into) {
      /* These three keep no week of their own, so they belong beside the
         calendar rather than inside it. */
      var group = document.querySelector("#enq-city optgroup[label='By appointment']");
      if (!group) return;
      into.appendChild(card("By appointment, any week",
        Array.prototype.map.call(group.querySelectorAll("option"), function (option) {
          return option.textContent;
        }).join(" \u00b7 "), false));
    }

    var list = document.querySelector("[data-weeks]");
    if (list) {
      var clinics = scheduled();
      var placed = clinics.length > 0 && clinics.every(function (clinic) {
        return clinic.week === "A" || clinic.week === "B";
      });

      list.textContent = "";

      if (placed) {
        for (var i = 0; i < 6; i++) {
          var monday = addWeeks(thisWeek, i);
          var letter = weekLetter(monday);
          var open = clinics.filter(function (clinic) { return clinic.week === letter; })
                            .map(function (clinic) { return clinic.name; });
          var saturday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 5);
          var shut = closedDates().filter(function (date) {
            return date >= monday && date <= saturday;
          });
          var body = open.length ? open.join(" · ") : "By appointment only";
          if (shut.length) body += " — closed " + sayDates(shut);
          list.appendChild(card(rangeOf(monday), body, i === 0));
        }
        appendByAppointment(list);
        fill("[data-rota-heading]", "Which clinics are open, week by week");
      } else {
        for (var c = 0; c < clinics.length; c++) {
          list.appendChild(card(clinics[c].name, clinics[c].days, false));
        }
        appendByAppointment(list);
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

  /* --- clinic days ---------------------------------------------------------
     The clinics and their days are written once, as data-days attributes on
     the options of the city picker in index.html. This reads them from there:
     a line under the picker that follows the choice, and the list beside the
     form. One place to edit when a clinic changes its hours, and no way for
     the two to disagree. */
  (function () {
    var picker = document.getElementById("enq-city");
    if (!picker) return;

    var hint = document.getElementById("enq-city-days");
    if (hint) {
      picker.addEventListener("change", function () {
        var chosen = picker.options[picker.selectedIndex];
        hint.textContent = chosen ? (chosen.getAttribute("data-days") || "") : "";
      });
      var first = picker.options[picker.selectedIndex];
      if (first) hint.textContent = first.getAttribute("data-days") || "";
    }

    var list = document.querySelector("[data-clinic-list]");
    if (!list) return;
    var rows = document.createDocumentFragment();
    var groups = picker.querySelectorAll("optgroup");
    for (var g = 0; g < groups.length; g++) {
      if (groups[g].label === "Not sure") continue;
      var options = groups[g].querySelectorAll("option");
      for (var o = 0; o < options.length; o++) {
        var row = document.createElement("div");
        var dt = document.createElement("dt");
        dt.textContent = options[o].textContent;
        var dd = document.createElement("dd");
        dd.textContent = options[o].getAttribute("data-days") || "";
        row.appendChild(dt);
        row.appendChild(dd);
        rows.appendChild(row);
      }
    }
    /* The first row is the "pick one on the form" fallback, which is what a
       visitor without JavaScript keeps. With JavaScript they get the clinics
       themselves, so it goes. */
    if (list.firstElementChild) list.removeChild(list.firstElementChild);
    list.insertBefore(rows, list.firstChild);
  })();

  /* --- enquiry form ------------------------------------------------------- */
  /* Two modes, decided by whether the form's action is still a placeholder.

     Unconfigured: the form composes a labelled block the visitor copies and
     sends themselves, and says plainly that it does not send. Configured with
     an endpoint that accepts a POSTed FormData and emails it on — the clinic's
     own /api/enquiry function, or any relay service: it posts and confirms
     inline.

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
      var service = (data.get("service") || "").toString();
      var note = (data.get("note") || "").toString().trim();
      if (service.indexOf("Something else") === 0 && !note) {
        show("Please say what you need in the box below \u2014 that is the one thing we cannot guess.", "", false);
        return;
      }
      if (!data.get("consent")) {
        show("Please tick the consent box \u2014 the privacy notice linked beside it says what we do with your details.", "", false);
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
          if (response.status === 400) {
            return response.json().catch(function () { return {}; }).then(function (body) {
              show(body.error || "Something in the form needs a look.", "", false);
              throw { handled: true };
            });
          }
          if (!response.ok) throw new Error(response.status);
          form.reset();
          show("Salamat po \u2014 your request is with the front desk. You will get a reply with open slots and the city for that week. Nothing is booked until you confirm.", "", false);
        })
        .catch(function (error) {
          if (error && error.handled) return;
          show("That did not send \u2014 sorry po. Copy the block below and send it to the clinic instead, and nothing you typed is lost.", text, true);
        })
        .then(function () {
          if (button) { button.disabled = false; button.textContent = "Send my request"; }
        });
    });

    var picker = document.getElementById("enq-service");
    var noteHint = document.getElementById("enq-note-hint");
    var noteBox = document.getElementById("enq-note");
    if (picker && noteHint && noteBox) {
      var hintWas = noteHint.textContent;
      picker.addEventListener("change", function () {
        var other = picker.value.indexOf("Something else") === 0;
        noteHint.textContent = other
          ? "Please tell us here what you need \u2014 a sentence is plenty."
          : hintWas;
        noteBox.setAttribute("aria-required", other ? "true" : "false");
        if (other) noteBox.focus();
      });
    }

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
})();
