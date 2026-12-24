export const ZONE = 'America/Detroit';
export const OPEN_HOUR = 9;
export const CLOSE_HOUR = 20;

const parts = (date) => Object.fromEntries(
  new Intl.DateTimeFormat('en-US', {
    timeZone: ZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit',
  }).formatToParts(date).map((p) => [p.type, p.value]));

export const localDay = (date) => { const p = parts(date); return `${p.year}-${p.month}-${p.day}`; };
export const inSendingHours = (date = new Date()) => {
  const hour = Number(parts(date).hour);
  return hour >= OPEN_HOUR && hour < CLOSE_HOUR;
};
// "2027-01-03T09:00" typed by someone in Michigan -> the real moment.
export function fromLocalInput(value) {
  const wanted = Date.parse(`${value}:00Z`);
  if (Number.isNaN(wanted)) return null;
  let guess = wanted;
  for (let i = 0; i < 2; i++) {
    const p = parts(new Date(guess));
    guess += wanted - Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00Z`);
  }
  return new Date(guess);
}
export const show = (date) => new Intl.DateTimeFormat('en-US', {
  timeZone: ZONE, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
}).format(new Date(date));
