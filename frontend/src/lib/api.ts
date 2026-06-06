const BASE = import.meta.env.VITE_API_URL

// Types matching the API contract (section 7) exactly. No invented fields.
export interface StatItem {
  key: string
  count: number
}

export interface StatsResponse {
  total: number
  byDepartment: StatItem[]
  byArea: StatItem[]
  byEducation: StatItem[]
}

export interface AnalyzeRequest {
  idea: string
  department?: string
  area?: "urbano" | "rural" | null
}

export interface Breakdown {
  byDepartment: StatItem[]
  byAgeBand: StatItem[]
  byEducation: StatItem[]
}

export interface Sample {
  occupation: string
  age: number
  municipality: string
  persona: string
  career_goals: string
}

export interface AnalyzeResponse {
  total: number
  breakdown: Breakdown
  samples: Sample[]
  summary: string
}

export async function getStats(): Promise<StatsResponse> {
  const r = await fetch(`${BASE}/api/stats`, { credentials: "include" })
  if (!r.ok) throw new Error("stats failed")
  return r.json()
}

export async function analyze(body: AnalyzeRequest): Promise<AnalyzeResponse> {
  const r = await fetch(`${BASE}/api/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  })
  if (r.status === 401) throw new Error("unauthorized")
  if (!r.ok) throw new Error("analyze failed")
  return r.json()
}
