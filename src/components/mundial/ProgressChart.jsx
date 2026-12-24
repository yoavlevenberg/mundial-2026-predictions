import { useMemo, useState } from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { participantPredictions, leaderboardMatches } from "@/data/extraData";
import { calcPoints } from "@/lib/scoring";

const ALL_NAMES = Object.keys(participantPredictions);

// Group matches by date to create chart "stages"
function buildChartData(scores) {
  // Group matches by date
  const byDate = {};
  leaderboardMatches.forEach(m => {
    if (!byDate[m.date]) byDate[m.date] = [];
    byDate[m.date].push(m);
  });

  const sortedDates = Object.keys(byDate).sort((a, b) => {
    const [da, ma] = a.split("/").map(Number);
    const [db, mb] = b.split("/").map(Number);
    return ma !== mb ? ma - mb : da - db;
  });

  // Running totals per participant
  const running = {};
  ALL_NAMES.forEach(n => { running[n] = 0; });

  // Build data points — one per date
  const chartData = [];
  for (const date of sortedDates) {
    const matchesOnDate = byDate[date];
    let anyPlayed = false;

    matchesOnDate.forEach(m => {
      const actual = scores[m.id];
      if (!actual || actual[0] === "" || actual[1] === "" || actual[0] === null) return;
      anyPlayed = true;
      ALL_NAMES.forEach(name => {
        const pred = participantPredictions[name][m.id];
        if (!pred) return;
        const pts = calcPoints(pred, actual);
        if (pts !== null) running[name] += pts;
      });
    });

    if (anyPlayed) {
      const point = { date };
      ALL_NAMES.forEach(n => { point[n] = running[n]; });
      chartData.push(point);
    }
  }

  return chartData;
}

const LINE_COLORS = [
  "#f5c542","#43d17a","#5cc8ff","#ff6b5e","#b39ddb","#80cbc4","#ffb74d","#f48fb1",
  "#a5d6a7","#90caf9","#ffe082","#ce93d8","#80deea","#ef9a9a","#bcaaa4","#fff176",
  "#c5e1a5","#b0bec5","#ff8a65","#e6ee9c","#f5c542","#43d17a","#5cc8ff","#ff6b5e",
  "#b39ddb","#80cbc4","#ffb74d","#f48fb1","#a5d6a7","#90caf9","#ffe082","#ce93d8",
  "#80deea","#ef9a9a","#bcaaa4","#fff176","#c5e1a5","#b0bec5","#ff8a65","#e6ee9c",
];

const MAX_VISIBLE = 8; // default: top 8

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  const sorted = [...payload].sort((a, b) => b.value - a.value);
  return (
    <div className="rounded-[10px] p-3 text-[11px] shadow-xl"
         style={{ background: "rgba(5,12,30,.97)", border: "1px solid rgba(92,200,255,.25)", maxWidth: 220 }}>
      <div className="font-bold mb-2 text-[12px]" style={{ color: "var(--gold)" }}>📅 {label}</div>
      {sorted.slice(0, 8).map((entry, i) => (
        <div key={entry.dataKey} className="flex items-center justify-between gap-3 py-0.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="w-2 h-2 rounded-full flex-none" style={{ background: entry.color }} />
            <span className="truncate" style={{ color: "var(--txt)" }}>{entry.dataKey}</span>
          </div>
          <span className="font-mono font-bold flex-none" style={{ color: entry.color }}>{entry.value}</span>
        </div>
      ))}
      {sorted.length > 8 && (
        <div className="text-[10px] mt-1" style={{ color: "var(--muted-color)" }}>+{sorted.length - 8} נוספים...</div>
      )}
    </div>
  );
}

export default function ProgressChart({ scores, currentUser }) {
  const [showAll, setShowAll] = useState(false);
  const [highlightUser, setHighlightUser] = useState(currentUser || null);

  const chartData = useMemo(() => buildChartData(scores), [scores]);

  // Compute final totals to pick top N
  const finalTotals = useMemo(() => {
    const last = chartData[chartData.length - 1];
    if (!last) return [];
    return ALL_NAMES
      .map(n => ({ name: n, pts: last[n] || 0 }))
      .sort((a, b) => b.pts - a.pts);
  }, [chartData]);

  const visibleNames = useMemo(() => {
    if (showAll) return ALL_NAMES;
    // Top N + current user if not in top N
    const top = finalTotals.slice(0, MAX_VISIBLE).map(x => x.name);
    if (highlightUser && !top.includes(highlightUser)) top.push(highlightUser);
    return top;
  }, [showAll, finalTotals, highlightUser]);

  if (chartData.length < 2) {
    return (
      <div className="rounded-[14px] p-6 text-center text-[13px]"
           style={{ background: "var(--panel)", border: "1px solid var(--border-color)", color: "var(--muted-color)" }}>
        ממתין לנתונים מספיקים להצגת גרף...
      </div>
    );
  }

  return (
    <div className="rounded-[14px] p-4"
         style={{ background: "var(--panel)", border: "1px solid var(--border-color)" }}>
      {/* Header */}
      <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
        <div>
          <div className="font-bold text-[14px]">📈 קצב צבירת נקודות</div>
          <div className="text-[10px] mt-0.5" style={{ color: "var(--muted-color)" }}>
            {showAll ? `כל ${ALL_NAMES.length} המשתתפים` : `טופ ${Math.min(MAX_VISIBLE, finalTotals.length)} + ${highlightUser ? "אני" : ""}`}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {currentUser && highlightUser !== currentUser && (
            <button onClick={() => setHighlightUser(currentUser)}
                    className="text-[10px] px-2 py-1 rounded-[7px] border"
                    style={{ background: "rgba(92,200,255,.1)", color: "#5cc8ff", borderColor: "rgba(92,200,255,.3)" }}>
              הצג אותי
            </button>
          )}
          <button onClick={() => setShowAll(v => !v)}
                  className="text-[10px] px-2 py-1 rounded-[7px] border"
                  style={{ background: "rgba(245,197,66,.1)", color: "var(--gold)", borderColor: "rgba(245,197,66,.3)" }}>
            {showAll ? "טופ בלבד" : "הצג הכל"}
          </button>
        </div>
      </div>

      {/* Chart */}
      <ResponsiveContainer width="100%" height={220}>
        <LineChart data={chartData} margin={{ top: 4, right: 8, left: -24, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,.05)" />
          <XAxis dataKey="date" tick={{ fontSize: 9, fill: "var(--muted-color)" }} />
          <YAxis tick={{ fontSize: 9, fill: "var(--muted-color)" }} />
          <Tooltip content={<CustomTooltip />} />
          {visibleNames.map((name, i) => {
            const isMe = name === currentUser;
            const colorIdx = finalTotals.findIndex(x => x.name === name);
            const color = isMe ? "#5cc8ff" : LINE_COLORS[colorIdx % LINE_COLORS.length];
            return (
              <Line
                key={name}
                type="monotone"
                dataKey={name}
                stroke={color}
                strokeWidth={isMe ? 2.5 : 1.5}
                dot={false}
                strokeOpacity={highlightUser && highlightUser !== name && !isMe ? 0.25 : 1}
              />
            );
          })}
        </LineChart>
      </ResponsiveContainer>

      {/* Legend — top 5 */}
      <div className="flex flex-wrap gap-2 mt-3">
        {finalTotals.slice(0, 5).map((item, i) => {
          const colorIdx = finalTotals.findIndex(x => x.name === item.name);
          const color = item.name === currentUser ? "#5cc8ff" : LINE_COLORS[colorIdx % LINE_COLORS.length];
          return (
            <button key={item.name}
                    onClick={() => setHighlightUser(h => h === item.name ? null : item.name)}
                    className="flex items-center gap-1.5 text-[10px] px-2 py-1 rounded-[6px] transition-all"
                    style={{
                      background: highlightUser === item.name ? `${color}22` : "rgba(255,255,255,.04)",
                      border: `1px solid ${highlightUser === item.name ? color : "rgba(255,255,255,.08)"}`,
                    }}>
              <span className="w-2 h-2 rounded-full flex-none" style={{ background: color }} />
              <span style={{ color: highlightUser === item.name ? color : "var(--txt)" }}>{item.name}</span>
              <span className="font-mono font-bold" style={{ color }}>{item.pts}</span>
            </button>
          );
        })}
        {currentUser && finalTotals.findIndex(x => x.name === currentUser) >= 5 && (() => {
          const myEntry = finalTotals.find(x => x.name === currentUser);
          return (
            <button onClick={() => setHighlightUser(h => h === currentUser ? null : currentUser)}
                    className="flex items-center gap-1.5 text-[10px] px-2 py-1 rounded-[6px] transition-all"
                    style={{
                      background: highlightUser === currentUser ? "rgba(92,200,255,.15)" : "rgba(255,255,255,.04)",
                      border: `1px solid ${highlightUser === currentUser ? "#5cc8ff" : "rgba(92,200,255,.3)"}`,
                    }}>
              <span className="w-2 h-2 rounded-full flex-none" style={{ background: "#5cc8ff" }} />
              <span style={{ color: "#5cc8ff" }}>{currentUser} (אני)</span>
              <span className="font-mono font-bold" style={{ color: "#5cc8ff" }}>{myEntry?.pts}</span>
            </button>
          );
        })()}
      </div>
    </div>
  );
}