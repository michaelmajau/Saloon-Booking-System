type CalendarAppointment = {
  appointment_id: string;
  appointment_date: string;
  start_time: string;
  end_time: string;
};

function calendarTime(date: string, time: string) {
  return new Date(date + "T" + time + "+03:00")
    .toISOString().replace(/[-:]|\.\d{3}/g, "");
}

export function downloadAppointment(appointment: CalendarAppointment) {
  const { appointment_id, appointment_date, start_time, end_time } = appointment;
  const dtstamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Bookify//Appointments//EN",
    "BEGIN:VEVENT",
    "UID:" + appointment_id + "@bookify",
    "DTSTAMP:" + dtstamp,
    "DTSTART:" + calendarTime(appointment_date, start_time),
    "DTEND:" + calendarTime(appointment_date, end_time),
    "SUMMARY:Bookify appointment",
    ...["-P1D", "-PT1H"].flatMap((trigger) => [
      "BEGIN:VALARM",
      "TRIGGER:" + trigger,
      "ACTION:DISPLAY",
      "DESCRIPTION:Bookify appointment reminder",
      "END:VALARM",
    ]),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  const url = URL.createObjectURL(new Blob([lines.join("\r\n") + "\r\n"], {
    type: "text/calendar;charset=utf-8",
  }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "bookify-appointment.ics";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
