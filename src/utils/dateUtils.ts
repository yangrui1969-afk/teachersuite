export const getWeekdayCount = (startDate: Date, endDate: Date) => {
  if (startDate > endDate) return 0;
  let count = 0;
  const curr = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
  const stop = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
  while (curr <= stop) {
    const day = curr.getDay();
    if (day !== 0 && day !== 6) {
      count++;
    }
    curr.setDate(curr.getDate() + 1);
  }
  return count;
};

export const getTermDetails = (startStr?: string, endStr?: string) => {
  if (!startStr || !endStr) return null;
  const start = new Date(startStr);
  const end = new Date(endStr);
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || start > end) return null;

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const totalDays = getWeekdayCount(start, end);
  const totalWeeks = Math.ceil(totalDays / 5);

  let elapsedDays = 0;
  if (today >= start) {
    const calcEnd = today > end ? end : today;
    elapsedDays = getWeekdayCount(start, calcEnd);
  }
  const elapsedWeeks = Math.min(totalWeeks, Math.ceil(elapsedDays / 5));

  const remainingDays = Math.max(0, totalDays - elapsedDays);
  const remainingWeeks = Math.max(0, totalWeeks - elapsedWeeks);

  const isActive = today >= start && today <= end;
  const isPast = today > end;
  const isFuture = today < start;

  return {
    totalDays,
    totalWeeks,
    elapsedDays,
    elapsedWeeks,
    remainingDays,
    remainingWeeks,
    isActive,
    isPast,
    isFuture
  };
};

export const getTrackerInfo = (config: any) => {
  const t1 = getTermDetails(config.term1Start, config.term1End);
  const t2 = getTermDetails(config.term2Start, config.term2End);
  const t3 = getTermDetails(config.term3Start, config.term3End);

  if (t1?.isActive) return { term: '1', ...t1 };
  if (t2?.isActive) return { term: '2', ...t2 };
  if (t3?.isActive) return { term: '3', ...t3 };

  return null;
};
