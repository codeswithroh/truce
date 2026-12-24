interface Reminder {
  id: string;
  title: string;
  at: number;
  url: string;
}

const HALF_HOUR = 1800;

const stamp = (seconds: number) => new Date(seconds * 1000).toISOString().replace(/[-:]|\.\d{3}/g, "");
const escape = (text: string) => text.replace(/[\\;,]/g, "\\$&").replace(/\n/g, "\\n");

const calendarText = ({ id, title, at, url }: Reminder) =>
  [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Truce//Deadlines//EN",
    "BEGIN:VEVENT",
    `UID:${id}@truce`,
    `DTSTAMP:${stamp(Date.now() / 1000)}`,
    `DTSTART:${stamp(at - HALF_HOUR)}`,
    `DTEND:${stamp(at)}`,
    `SUMMARY:${escape(title)}`,
    `URL:${url}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escape(title)}`,
    "TRIGGER:-P1D",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

export const saveReminder = (reminder: Reminder) => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([calendarText(reminder)], { type: "text/calendar" }));
  link.download = `${reminder.id}.ics`;
  link.click();
  URL.revokeObjectURL(link.href);
};
