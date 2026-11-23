export function countdownParts(targetDate: string | Date, now: number) {
  const target = new Date(targetDate).getTime();
  const secondsLeft = Number.isFinite(target) ? Math.max(0, Math.ceil((target - now) / 1000)) : 0;
  return {
    days: Math.floor(secondsLeft / 86400),
    hours: Math.floor(secondsLeft / 3600) % 24,
    minutes: Math.floor(secondsLeft / 60) % 60,
    seconds: secondsLeft % 60,
    ended: secondsLeft === 0,
  };
}
