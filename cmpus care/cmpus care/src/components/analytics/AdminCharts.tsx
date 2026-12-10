"use client";

import React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function AdminCharts({
  categoryDistribution,
  trends,
}: {
  categoryDistribution: Array<{ name: string; count: number }>;
  trends: Array<{ day: string; submitted: number; resolved: number }>;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Requests by Support Category</CardTitle>
          <CardDescription>Aggregated volume across campus support teams (privacy-preserving).</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height={288} minWidth={0}>
              <BarChart
                data={categoryDistribution.slice(0, 8)}
                layout="vertical"
                margin={{ top: 5, right: 20, left: 10, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis
                  dataKey="name"
                  type="category"
                  width={155}
                  tick={{ fontSize: 11 }}
                />
                <Tooltip />
                <Bar dataKey="count" fill="#16A34A" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">7-Day Intake vs Resolution Trend</CardTitle>
          <CardDescription>Daily support volume compared with resolved outcomes.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height={288} minWidth={0}>
              <AreaChart data={trends} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="submitted"
                  stroke="#172554"
                  fill="#172554"
                  fillOpacity={0.14}
                  name="Submitted"
                />
                <Area
                  type="monotone"
                  dataKey="resolved"
                  stroke="#16A34A"
                  fill="#16A34A"
                  fillOpacity={0.22}
                  name="Resolved"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
