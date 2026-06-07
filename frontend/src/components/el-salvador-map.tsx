import { useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { geoMercator, geoPath } from "d3-geo"
import type { ExtendedFeature, ExtendedFeatureCollection } from "d3-geo"

import geoData from "@/data/el-salvador-departments.geo.json"

const WIDTH = 800
const HEIGHT = 460

// GeoJSON de geoBoundaries: shapeName viene con prefijo "Departamento de ".
const fc = geoData as unknown as ExtendedFeatureCollection

function deptName(f: ExtendedFeature): string {
  const raw = (f.properties as { shapeName?: string } | null)?.shapeName ?? ""
  return raw.replace(/^Departamento de /, "").trim()
}

export function ElSalvadorMap({
  data,
}: {
  data: { key: string; count: number }[]
}) {
  const { t } = useTranslation()
  const [hover, setHover] = useState<{ name: string; count: number } | null>(null)

  const features = useMemo(() => {
    const projection = geoMercator().fitSize([WIDTH, HEIGHT], fc)
    const path = geoPath(projection)
    const counts = new Map(data.map((d) => [d.key, d.count]))
    const max = Math.max(1, ...data.map((d) => d.count))
    return fc.features.map((f) => {
      const name = deptName(f)
      const count = counts.get(name) ?? 0
      return {
        name,
        count,
        d: path(f) ?? "",
        intensity: count ? 0.18 + 0.82 * (count / max) : 0.05,
      }
    })
  }, [data])

  return (
    <div className="relative w-full">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="h-auto w-full"
        role="img"
        aria-label="El Salvador"
      >
        {features.map((f) => {
          const active = hover?.name === f.name
          return (
            <path
              key={f.name}
              d={f.d}
              fill="var(--primary)"
              fillOpacity={active ? 1 : f.intensity}
              stroke="var(--background)"
              strokeWidth={active ? 1.5 : 0.75}
              className="cursor-pointer transition-all"
              onMouseEnter={() => setHover({ name: f.name, count: f.count })}
              onMouseLeave={() => setHover(null)}
            />
          )
        })}
      </svg>

      {hover && (
        <div className="pointer-events-none absolute left-3 top-3 rounded-md border bg-popover px-3 py-1.5 text-sm shadow-sm">
          <span className="font-medium">{hover.name}</span>
          <span className="ml-2 tabular-nums text-muted-foreground">
            {hover.count.toLocaleString()} {t("dashboard.mapPeople")}
          </span>
        </div>
      )}
    </div>
  )
}
