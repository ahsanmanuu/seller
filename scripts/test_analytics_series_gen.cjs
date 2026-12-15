const baseDate = new Date("2026-10-31T23:59:59Z");

function generateAnalyticsSeries(preset, startDate, endDate) {
  const p = (preset || "7d").toLowerCase();
  let daysCount = 7;
  let mode = "daily";
  let pointCount = 7;
  let rangeLabel = "7 Days";

  if (p === "7d") {
    daysCount = 7; mode = "daily"; pointCount = 7; rangeLabel = "7 Days (25–31 Oct 2026)";
  } else if (p === "14d") {
    daysCount = 14; mode = "daily"; pointCount = 14; rangeLabel = "14 Days (18–31 Oct 2026)";
  } else if (p === "30d" || p === "1m") {
    daysCount = 30; mode = "daily"; pointCount = 30; rangeLabel = "30 Days (Oct 2026)";
  } else if (p === "3m" || p === "90d") {
    daysCount = 90; mode = "weekly"; pointCount = 13; rangeLabel = "3 Months (Aug–Oct 2026)";
  } else if (p === "6m" || p === "180d") {
    daysCount = 180; mode = "monthly"; pointCount = 6; rangeLabel = "6 Months (May–Oct 2026)";
  } else if (p === "1y" || p === "1yr" || p === "365d") {
    daysCount = 365; mode = "monthly"; pointCount = 12; rangeLabel = "1 Year (Nov 2025 – Oct 2026)";
  } else if (p === "2y" || p === "2yr") {
    daysCount = 730; mode = "monthly"; pointCount = 24; rangeLabel = "2 Years (2024–2026)";
  } else if (p === "3y" || p === "3yr") {
    daysCount = 1095; mode = "monthly"; pointCount = 36; rangeLabel = "3 Years (2023–2026)";
  } else if (p === "5y" || p === "5yr") {
    daysCount = 1825; mode = "quarterly"; pointCount = 20; rangeLabel = "5 Years (2021–2026)";
  } else if (p === "6y" || p === "6yr") {
    daysCount = 2190; mode = "quarterly"; pointCount = 24; rangeLabel = "6 Years (2020–2026)";
  } else if (startDate && endDate) {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const diffDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000));
    daysCount = diffDays;
    rangeLabel = `${startDate} to ${endDate}`;
    if (diffDays <= 31) {
      mode = "daily"; pointCount = diffDays;
    } else if (diffDays <= 120) {
      mode = "weekly"; pointCount = Math.min(18, Math.ceil(diffDays / 7));
    } else if (diffDays <= 730) {
      mode = "monthly"; pointCount = Math.min(24, Math.ceil(diffDays / 30));
    } else {
      mode = "quarterly"; pointCount = Math.min(24, Math.ceil(diffDays / 90));
    }
  }

  const series = [];

  if (mode === "daily") {
    for (let i = pointCount - 1; i >= 0; i--) {
      const cur = new Date(baseDate.getTime() - i * 86400000);
      const dateStr = cur.toISOString().slice(0, 10);
      const label = cur.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
      const seed = (cur.getUTCDate() * 7) % 11;
      const orders = 14 + seed;
      series.push({
        date: dateStr,
        label,
        orders,
        dispatched: Math.floor(orders * 0.88),
        delivered: Math.floor(orders * 0.82),
        gmv: orders * 2850,
        slaRate: 98.8
      });
    }
  } else if (mode === "weekly") {
    for (let i = pointCount - 1; i >= 0; i--) {
      const cur = new Date(baseDate.getTime() - i * 7 * 86400000);
      const dateStr = cur.toISOString().slice(0, 10);
      const label = `W${Math.ceil(cur.getUTCDate() / 7)} ` + cur.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });
      const seed = (cur.getUTCDate() * 13) % 23;
      const orders = 85 + seed * 4;
      series.push({
        date: dateStr,
        label,
        orders,
        dispatched: Math.floor(orders * 0.90),
        delivered: Math.floor(orders * 0.86),
        gmv: orders * 2800,
        slaRate: 99.1
      });
    }
  } else if (mode === "monthly") {
    const curYear = baseDate.getUTCFullYear();
    const curMonth = baseDate.getUTCMonth();
    for (let i = pointCount - 1; i >= 0; i--) {
      const targetDate = new Date(Date.UTC(curYear, curMonth - i, 1));
      const dateStr = targetDate.toISOString().slice(0, 7);
      const label = targetDate.toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
      const seed = ((targetDate.getUTCMonth() + 1) * 31) % 47;
      const orders = 340 + seed * 12;
      series.push({
        date: dateStr,
        label,
        orders,
        dispatched: Math.floor(orders * 0.92),
        delivered: Math.floor(orders * 0.89),
        gmv: orders * 2950,
        slaRate: 99.3
      });
    }
  } else if (mode === "quarterly") {
    const curYear = baseDate.getUTCFullYear();
    const curMonth = baseDate.getUTCMonth();
    for (let i = pointCount - 1; i >= 0; i--) {
      const targetDate = new Date(Date.UTC(curYear, curMonth - i * 3, 1));
      const qNum = Math.floor(targetDate.getUTCMonth() / 3) + 1;
      const yrShort = String(targetDate.getUTCFullYear()).slice(-2);
      const label = `Q${qNum} '${yrShort}`;
      const seed = ((targetDate.getUTCFullYear() * 4 + qNum) * 17) % 59;
      const orders = 1150 + seed * 35;
      series.push({
        date: `${targetDate.getUTCFullYear()}-Q${qNum}`,
        label,
        orders,
        dispatched: Math.floor(orders * 0.94),
        delivered: Math.floor(orders * 0.91),
        gmv: orders * 3100,
        slaRate: 99.5
      });
    }
  }

  return { rangeLabel, mode, pointCount: series.length, series: series.slice(0, 3) };
}

const presetsToTest = ["7d", "14d", "30d", "3m", "6m", "1y", "2y", "3y", "5y", "6y"];
presetsToTest.forEach(p => {
  console.log(p, generateAnalyticsSeries(p));
});

console.log("Custom range:", generateAnalyticsSeries("custom", "2024-01-01", "2026-10-31"));

