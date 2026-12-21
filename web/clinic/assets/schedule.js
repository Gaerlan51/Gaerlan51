/* The clinic's exceptions — the one file the front desk edits.

   Everything else works the rotation out on its own: whole weeks alternating
   between Las Piñas and Cagayan de Oro. This file is where you say "not that
   week" or "not that day", and both the dashboard and the public booking page
   follow it.

   Two lists, and nothing else lives here:

     closed  a single day the clinic is shut. date is "YYYY-MM-DD", note is the
             reason patients and the front desk see. A closed day shows no
             slots anywhere.

     weeks   a whole week that does not follow the alternation. monday is that
             week's Monday as "YYYY-MM-DD" — it must be a Monday, and a date
             that is not one is ignored. city is "Las Piñas", "Cagayan de Oro"
             or "Closed" for a week with no clinic at all.

   Editing by hand is fine: keep the quotes and the commas. The Clinic days
   screen in the dashboard writes this file out for you if you would rather
   pick the dates and copy the result in. Dates in the past can stay; nothing
   reads them. */

window.CLINIC_SCHEDULE = {

  closed: [
    // { date: "2026-12-24", note: "Christmas Eve" },
    // { date: "2026-12-25", note: "Christmas Day" },
  ],

  weeks: [
    // { monday: "2026-12-28", city: "Closed", note: "Clinic closed between the holidays" },
    // { monday: "2027-01-04", city: "Las Piñas", note: "Swapped with the CDO week" },
  ]

};
