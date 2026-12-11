/** The static build and the browser use the same UTC day and collection order. */
export function dailyPick(count: number) {
  const now = new Date();
  return {
    index: count ? Math.floor(now.getTime() / 86_400_000) % count : -1,
    date: now.toISOString().slice(0, 10),
  };
}
