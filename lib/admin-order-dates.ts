export type OrderDateFilter = 'all' | 'today' | 'week' | 'custom';
const zone = 'Asia/Amman';
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

function parseDay(value: string) {
  if (!datePattern.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day ? date : null;
}

function dayText(date: Date) { return date.toISOString().slice(0, 10); }
function addDays(day: string, count: number) {
  const date = parseDay(day)!;
  date.setUTCDate(date.getUTCDate() + count);
  return dayText(date);
}
function jordanDay(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(now);
  const value = (type: string) => parts.find(part => part.type === type)!.value;
  return `${value('year')}-${value('month')}-${value('day')}`;
}
export const jordanToday = jordanDay;
function jordanOffset(instant: Date) {
  const part = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'shortOffset' })
    .formatToParts(instant).find(item => item.type === 'timeZoneName')!.value;
  const match = /^GMT([+-])(\d{1,2})(?::(\d{2}))?$/.exec(part);
  if (!match) throw new Error('Jordan timezone offset unavailable.');
  return (match[1] === '+' ? 1 : -1) * (Number(match[2]) * 60 + Number(match[3] ?? 0)) * 60_000;
}
function jordanMidnight(day: string) {
  const utcMidnight = parseDay(day)!.getTime();
  let instant = new Date(utcMidnight - jordanOffset(new Date(utcMidnight)));
  instant = new Date(utcMidnight - jordanOffset(instant));
  return instant;
}

export function orderDateBounds(mode: OrderDateFilter, startDate?: string, endDate?: string, now = new Date()) {
  if (mode === 'all') return null;
  let start: string;
  let end: string;
  if (mode === 'custom') {
    if (!startDate || !endDate || !parseDay(startDate) || !parseDay(endDate) || startDate > endDate)
      throw new Error('Invalid order date range.');
    start = startDate;
    end = endDate;
  } else {
    start = jordanDay(now);
    // Store weeks begin on Monday in Jordan, including at month/year boundaries.
    if (mode === 'week') start = addDays(start, -((parseDay(start)!.getUTCDay() + 6) % 7));
    end = mode === 'week' ? addDays(start, 6) : start;
  }
  return { $gte: jordanMidnight(start), $lt: jordanMidnight(addDays(end, 1)) };
}
