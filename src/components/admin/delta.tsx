/** Change against the previous period of the same length. */
export function Delta({ now, before }: { now: number; before: number }) {
  if (before === 0) return <>раньше данных не было</>;
  const change = Math.round(((now - before) / before) * 100);
  if (change === 0) return <>как в прошлый период</>;
  return (
    <>
      <span className={change > 0 ? "font-bold text-green-800" : "font-bold text-red-700"}>
        {change > 0 ? "+" : "−"}
        {Math.abs(change)}%
      </span>{" "}
      к прошлому периоду
    </>
  );
}
