"use client"

import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
} from "recharts"

interface Props {
  leadsOverTime: Array<{ date: string; count: number }>
  scoreDistribution: Array<{ label: string; count: number }>
  approvalStats: Array<{ label: string; count: number; color: string }>
}

const chartStyle = {
  background: "transparent",
  fontSize: "0.75rem",
  color: "var(--color-text-muted)",
}

export default function AnalyticsCharts({ leadsOverTime, scoreDistribution, approvalStats }: Props) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1.5rem" }}>
      {/* Leads over time */}
      <div className="surface" style={{ padding: "1.5rem" }}>
        <h2 style={{ fontSize: "0.9375rem", fontWeight: 600, marginBottom: "1.25rem" }}>Lead Volume (30d)</h2>
        {leadsOverTime.length === 0 ? (
          <p style={{ color: "var(--color-text-muted)", fontSize: "0.875rem", textAlign: "center", padding: "2rem 0" }}>
            No data yet
          </p>
        ) : (
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={leadsOverTime}>
              <XAxis
                dataKey="date"
                tick={{ ...chartStyle, fontSize: 10 }}
                tickFormatter={(v) => v.slice(5)}
                axisLine={false}
                tickLine={false}
              />
              <YAxis tick={chartStyle} axisLine={false} tickLine={false} width={24} />
              <Tooltip
                contentStyle={{ background: "#111118", border: "1px solid #2a2a38", borderRadius: 6, fontSize: 12 }}
                labelStyle={{ color: "#a0a0b8" }}
                itemStyle={{ color: "#6366f1" }}
              />
              <Line
                type="monotone"
                dataKey="count"
                stroke="var(--color-accent)"
                strokeWidth={2}
                dot={false}
                name="Leads"
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Score distribution */}
      <div className="surface" style={{ padding: "1.5rem" }}>
        <h2 style={{ fontSize: "0.9375rem", fontWeight: 600, marginBottom: "1.25rem" }}>Score Distribution</h2>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={scoreDistribution}>
            <XAxis dataKey="label" tick={chartStyle} axisLine={false} tickLine={false} />
            <YAxis tick={chartStyle} axisLine={false} tickLine={false} width={24} />
            <Tooltip
              contentStyle={{ background: "#111118", border: "1px solid #2a2a38", borderRadius: 6, fontSize: 12 }}
              labelStyle={{ color: "#a0a0b8" }}
              itemStyle={{ color: "#6366f1" }}
            />
            <Bar dataKey="count" fill="var(--color-accent)" radius={[4, 4, 0, 0]} name="Leads" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Approval stats */}
      <div className="surface" style={{ padding: "1.5rem" }}>
        <h2 style={{ fontSize: "0.9375rem", fontWeight: 600, marginBottom: "1.25rem" }}>Approval Status</h2>
        <div style={{ display: "flex", gap: "1rem" }}>
          {approvalStats.map((s) => (
            <div
              key={s.label}
              style={{
                flex: 1,
                padding: "1.25rem",
                background: "var(--color-surface-2)",
                borderRadius: "8px",
                textAlign: "center",
              }}
            >
              <p style={{ fontSize: "2rem", fontWeight: 700, color: s.color }}>{s.count}</p>
              <p style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", marginTop: "0.25rem" }}>{s.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* AI Ops placeholder */}
      <div className="surface" style={{ padding: "1.5rem" }}>
        <h2 style={{ fontSize: "0.9375rem", fontWeight: 600, marginBottom: "1.25rem" }}>Coming Soon</h2>
        <p style={{ color: "var(--color-text-muted)", fontSize: "0.875rem", lineHeight: 1.7 }}>
          Email open rates, reply rates, campaign attribution, and revenue influence tracking are
          coming in a future update.
        </p>
      </div>
    </div>
  )
}