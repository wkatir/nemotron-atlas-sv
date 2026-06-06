import { createFileRoute } from "@tanstack/react-router"
import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { useRequireAuth } from "@/lib/use-require-auth"
import { getStats, type StatsResponse } from "@/lib/api"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { AppShell } from "@/components/app-shell"
import { SectionCards } from "@/components/section-cards"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"

export const Route = createFileRoute("/dashboard")({
  component: Dashboard,
})

function Dashboard() {
  const { t } = useTranslation()
  const { session, isPending } = useRequireAuth()

  const [stats, setStats] = useState<StatsResponse | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true
    async function load() {
      setLoading(true)
      try {
        const s = await getStats()
        if (mounted) setStats(s)
      } catch (e) {
        console.error(e)
      } finally {
        if (mounted) setLoading(false)
      }
    }
    if (session) void load()
    return () => {
      mounted = false
    }
  }, [session])

  if (isPending || !session) {
    return (
      <main className="p-8">
        <Skeleton className="h-10 w-48" />
      </main>
    )
  }

  return (
    <AppShell title={t("dashboard.title")} user={session.user}>
      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">
          {t("dashboard.generalStats")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("dashboard.generalStatsDesc")}
        </p>
      </div>

      <SectionCards stats={stats} loading={loading} />

      {stats && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>{t("dashboard.distributionByDept")}</CardTitle>
              <CardDescription>
                {t("dashboard.distributionByDeptDesc")}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ChartContainer
                config={
                  {
                    count: { label: t("analysis.persons"), color: "var(--primary)" },
                  } satisfies ChartConfig
                }
                className="h-[280px] w-full"
              >
                <BarChart
                  data={[...stats.byDepartment].sort((a, b) => b.count - a.count)}
                >
                  <CartesianGrid vertical={false} />
                  <XAxis
                    dataKey="key"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    angle={-30}
                    textAnchor="end"
                    height={70}
                    tickFormatter={(v: string) =>
                      v.length > 12 ? v.slice(0, 11) + "…" : v
                    }
                  />
                  <YAxis tickLine={false} axisLine={false} />
                  <ChartTooltip
                    cursor={false}
                    content={<ChartTooltipContent indicator="dot" />}
                  />
                  <Bar dataKey="count" fill="var(--color-count)" radius={4} />
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>

          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>{t("dashboard.allDepartments")}</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
                {stats.byDepartment.map((d, idx) => (
                  <div
                    key={idx}
                    className="flex justify-between border-b py-1 last:border-0"
                  >
                    <span>{d.key}</span>
                    <span className="font-medium tabular-nums">
                      {d.count.toLocaleString()}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t("dashboard.byEducation")}</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-y-1 text-sm">
                {stats.byEducation.map((e, idx) => (
                  <div
                    key={idx}
                    className="flex justify-between border-b py-1 last:border-0"
                  >
                    <span>{e.key}</span>
                    <span className="font-medium tabular-nums">
                      {e.count.toLocaleString()}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          <p className="text-xs text-muted-foreground">
            {t("dashboard.realCounts")}
          </p>
        </>
      )}
    </AppShell>
  )
}
