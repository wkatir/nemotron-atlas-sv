import { useTranslation } from "react-i18next"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardAction,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { UsersIcon } from "lucide-react"
import type { StatsResponse } from "@/lib/api"

interface SectionCardsProps {
  stats?: StatsResponse | null
  loading?: boolean
}

export function SectionCards({ stats, loading }: SectionCardsProps) {
  const { t } = useTranslation()

  if (loading || !stats) {
    return (
      <div className="grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-linear-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs lg:px-6 @xl/main:grid-cols-2 @5xl/main:grid-cols-4 dark:*:data-[slot=card]:bg-card">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i} className="@container/card">
            <CardHeader>
              <CardDescription>{t("cards.loading")}</CardDescription>
              <div className="h-8 w-24 animate-pulse rounded bg-muted" />
            </CardHeader>
          </Card>
        ))}
      </div>
    )
  }

  const total = stats.total
  const areaSummary = stats.byArea.map((a) => `${a.key || "—"}: ${a.count.toLocaleString()}`).join(" • ")
  const topDepts = [...stats.byDepartment].sort((a, b) => b.count - a.count).slice(0, 3)
  const eduSample = stats.byEducation.slice(0, 4)

  return (
    <div className="grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-linear-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs lg:px-6 @xl/main:grid-cols-2 @5xl/main:grid-cols-4 dark:*:data-[slot=card]:bg-card">
      <Card className="@container/card">
        <CardHeader>
          <CardDescription>{t("cards.totalPersons")}</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            {total.toLocaleString()}
          </CardTitle>
          <CardAction>
            <Badge variant="outline">
              <UsersIcon />
              {t("cards.real")}
            </Badge>
          </CardAction>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          <div className="line-clamp-1 flex gap-2 font-medium">
            {t("cards.nemotronDataset")}
          </div>
          <div className="text-muted-foreground">
            {t("cards.censusRecords")}
          </div>
        </CardFooter>
      </Card>

      <Card className="@container/card">
        <CardHeader>
          <CardDescription>{t("cards.byArea")}</CardDescription>
          <CardTitle className="text-xl font-semibold tabular-nums">
            {t("cards.distribution")}
          </CardTitle>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          <div className="font-medium tabular-nums">{areaSummary}</div>
          <div className="text-muted-foreground">{t("cards.realCount")}</div>
        </CardFooter>
      </Card>

      <Card className="@container/card">
        <CardHeader>
          <CardDescription>{t("cards.top3Departments")}</CardDescription>
          <div className="text-xl font-semibold tabular-nums">
            {topDepts.length} {t("cards.highlighted")}
          </div>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          {topDepts.map((d, i) => (
            <div key={i} className="flex w-full justify-between font-medium tabular-nums">
              <span>{d.key}</span>
              <span>{d.count.toLocaleString()}</span>
            </div>
          ))}
          <div className="text-muted-foreground">{t("cards.of")} {stats.byDepartment.length} {t("cards.departments")}</div>
        </CardFooter>
      </Card>

      <Card className="@container/card">
        <CardHeader>
          <CardDescription>{t("cards.educationLevels")}</CardDescription>
          <CardTitle className="text-xl font-semibold tabular-nums">
            {t("cards.profileLabel")}
          </CardTitle>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          {eduSample.map((e, i) => (
            <div key={i} className="flex w-full justify-between text-sm">
              <span className="text-muted-foreground">{e.key}</span>
              <span className="tabular-nums font-medium">{e.count.toLocaleString()}</span>
            </div>
          ))}
          <div className="text-muted-foreground">{t("cards.realCountShort")}</div>
        </CardFooter>
      </Card>
    </div>
  )
}
