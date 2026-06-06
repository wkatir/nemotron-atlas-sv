import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { CircleMarker, MapContainer, TileLayer, Tooltip } from "react-leaflet"
import "leaflet/dist/leaflet.css"

import { Skeleton } from "@/components/ui/skeleton"

type DeptDatum = { key: string; count: number }

const CENTROIDS: Record<string, [number, number]> = {
  "Ahuachapán": [13.92, -89.85],
  "Cabañas": [13.88, -88.63],
  "Chalatenango": [14.04, -88.94],
  "Cuscatlán": [13.72, -88.93],
  "La Libertad": [13.67, -89.3],
  "La Paz": [13.5, -88.87],
  "La Unión": [13.34, -87.84],
  "Morazán": [13.7, -88.1],
  "San Miguel": [13.48, -88.18],
  "San Salvador": [13.69, -89.19],
  "San Vicente": [13.64, -88.78],
  "Santa Ana": [13.99, -89.56],
  "Sonsonate": [13.72, -89.72],
  "Usulután": [13.35, -88.44],
}

const MIN_RADIUS = 8
const MAX_RADIUS = 34

export function ElSalvadorMap({ data }: { data: DeptDatum[] }) {
  const { t } = useTranslation()
  const [mounted, setMounted] = useState(false)

  useEffect(() => setMounted(true), [])

  if (!mounted) {
    return <Skeleton className="h-[400px] w-full" />
  }

  const points = data.filter((d) => CENTROIDS[d.key] !== undefined)
  const maxCount = points.reduce((max, d) => Math.max(max, d.count), 0)

  const radiusFor = (count: number) => {
    if (maxCount <= 0) return MIN_RADIUS
    const ratio = Math.sqrt(count / maxCount)
    return MIN_RADIUS + ratio * (MAX_RADIUS - MIN_RADIUS)
  }

  return (
    <div className="h-[400px] w-full overflow-hidden rounded-lg">
      <MapContainer
        center={[13.79, -88.9]}
        zoom={8}
        scrollWheelZoom={false}
        className="h-full w-full"
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution="&copy; OpenStreetMap"
        />
        {points.map((d) => (
          <CircleMarker
            key={d.key}
            center={CENTROIDS[d.key]}
            radius={radiusFor(d.count)}
            pathOptions={{
              color: "var(--primary)",
              fillColor: "var(--primary)",
              fillOpacity: 0.5,
              weight: 1,
            }}
          >
            <Tooltip>
              {d.key}: {d.count.toLocaleString()} {t("dashboard.mapPeople")}
            </Tooltip>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  )
}
