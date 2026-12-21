/* Where the clinic runs, and when — the one file the front desk edits.

   Three lists, and nothing else lives here.

   places   every place Dr. Inciong holds sessions, in the order they should
            appear. Each one has:

              name      as patients should see it
              short     a few letters for the week grid and the chips
              city      the town, used to group the week ("" if you are not
                        sure — nothing breaks, the name is shown instead)
              every     "week" for the same days every week, "other" for a
                        fortnight, "appointment" for no fixed days at all
              weeks     fortnightly places only: "A" or "B", which of the two
                        weeks it runs. A is the week of Mon 7 Sep 2026 and
                        every second week after it. If a place is on the wrong
                        fortnight, swap this letter and it moves by a week.
              sessions  { day, from, to } — day is Mon…Sat, times are 24-hour.
                        A session may carry its own every: "week" to run every
                        week in a place that is otherwise fortnightly.

   closed   a single day the whole clinic is shut: { date: "YYYY-MM-DD", note }.
            No place holds sessions that day, and the dashboard says why.

   weeks    a week that does not follow the cadence: { monday, places: [...],
            note }. monday must be a Monday; places is the list of short names
            running that week, and an empty list closes the week. The Clinic
            days screen in the dashboard writes these for you.

   Editing by hand is fine: keep the quotes and the commas. */

window.CLINIC_SCHEDULE = {

  places: [
    {
      name: "UPHD Medical Center", short: "UPHD", city: "", every: "other", weeks: "A",
      sessions: [
        { day: "Tue", from: "09:00", to: "17:00" },
        { day: "Thu", from: "09:00", to: "11:00" }
      ]
    },
    {
      name: "LPCMC / City Med \u2014 PT and Rehab", short: "LPCMC", city: "Las Pi\u00f1as", every: "other", weeks: "A",
      sessions: [
        { day: "Mon", from: "09:00", to: "11:00" },
        { day: "Wed", from: "15:00", to: "17:00" },
        { day: "Fri", from: "09:00", to: "11:00" }
      ]
    },
    {
      name: "Binakayan Hospital Medical Center", short: "Binakayan", city: "", every: "other", weeks: "A",
      sessions: [
        { day: "Wed", from: "09:00", to: "11:00" }
      ]
    },
    {
      name: "ACE Medical Center \u2014 CDO", short: "ACE", city: "Cagayan de Oro", every: "other", weeks: "B",
      sessions: [
        { day: "Tue", from: "09:00", to: "12:00" },
        { day: "Thu", from: "09:00", to: "12:00" }
      ]
    },
    { name: "St Francis Hospital and Medical Center", short: "St Francis", city: "", every: "appointment", sessions: [] },
    { name: "GDI Physical Therapy and Acupuncture Clinic", short: "GDI", city: "", every: "appointment", sessions: [] },
    { name: "Pamplona Medical Center", short: "Pamplona", city: "", every: "appointment", sessions: [] }
  ],

  closed: [
    { date: "2026-12-24", note: "Christmas Eve" },
    { date: "2026-12-25", note: "Christmas Day" },
    { date: "2026-12-30", note: "Year-end break" },
    { date: "2026-12-31", note: "New Year\u2019s Eve" },
    { date: "2027-01-01", note: "New Year\u2019s Day" },
  ],

  weeks: [
    // { monday: "2026-12-28", places: [], note: "Clinic closed between the holidays" },
    // { monday: "2027-01-04", places: ["LPCMC", "UPHD"], note: "ACE week moved" },
  ]

};
