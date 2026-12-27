import React from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';

export default function WeightChart({ data }) {
  if (!data || data.length === 0) {
    return (
      <div className="h-44 rounded-xl bg-obsidian-800/70 border border-white/[0.06] flex items-center justify-center text-xs text-zinc-500">
        No weight logs yet. Add your first weight above or say &ldquo;my weight is 72.4 kg&rdquo; in chat.
      </div>
    );
  }

  const formatted = data.map((d) => ({
    ...d,
    label: d.log_date.slice(5),
  }));

  const weights = data.map((d) => Number(d.weight_kg));
  const minW = Math.floor(Math.min(...weights) - 1);
  const maxW = Math.ceil(Math.max(...weights) + 1);

  return (
    <div className="h-48 w-full rounded-xl bg-obsidian-800/60 border border-white/[0.06] p-2">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={formatted} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
          <XAxis
            dataKey="label"
            tick={{ fill: '#71717a', fontSize: 10 }}
            axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
            tickLine={false}
          />
          <YAxis
            domain={[minW, maxW]}
            tick={{ fill: '#71717a', fontSize: 10 }}
            axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#16181f',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '10px',
              fontSize: '12px',
              color: '#f4f4f5',
            }}
            formatter={(val) => [`${val} kg`, 'Weight']}
          />
          <Line
            type="monotone"
            dataKey="weight_kg"
            stroke="#10b981"
            strokeWidth={2.5}
            dot={{ r: 3.5, fill: '#10b981', strokeWidth: 0 }}
            activeDot={{ r: 5, fill: '#34d399' }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
