/** "1 period", "3 periods": a streak is counted in the habit's own periods (days, weeks or months). */
export const periods = (count: number) => `${count} ${count === 1 ? "period" : "periods"}`
