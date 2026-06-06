import Anthropic from "@anthropic-ai/sdk"
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod"
import { z } from "zod"

const MAP_MODEL = "claude-haiku-4-5"

// Schema laxo para la API: structured outputs NO soporta keywords como minimum/maximum,
// así que acá no usamos .min()/.max(); la normalización se hace en clampMap().
const MapApiSchema = z.object({
  occupation_keywords: z.array(z.string()),
  age_min: z.number().int(),
  age_max: z.number().int(),
  area: z.enum(["urbano", "rural"]).nullable(),
  interest_keywords: z.array(z.string()),
})

// Schema estricto para validar/normalizar el resultado final que usa el backend.
export const MapSchema = z.object({
  occupation_keywords: z.array(z.string()),
  age_min: z.number().int().min(0).max(120),
  age_max: z.number().int().min(0).max(120),
  area: z.enum(["urbano", "rural"]).nullable(),
  interest_keywords: z.array(z.string()),
})
export type MapResult = z.infer<typeof MapSchema>

const MAP_SYSTEM = `Sos un mapeador. Convertís la idea de mercado del usuario en filtros para una base
demográfica de El Salvador. Columnas: occupation (texto libre), age (int), area ("urbano"|"rural"),
department (14 deptos). Devolvé SOLO los filtros pedidos. NO devuelvas cantidades, conteos ni estimaciones.`

function clampMap(raw: z.infer<typeof MapApiSchema>): MapResult {
  const lo = Math.min(Math.max(raw.age_min, 0), 120)
  const hi = Math.min(Math.max(raw.age_max, 0), 120)
  return MapSchema.parse({
    ...raw,
    age_min: Math.min(lo, hi),
    age_max: Math.max(lo, hi),
  })
}

/**
 * Texto libre del usuario -> filtros estructurados. NUNCA devuelve cantidades.
 * 1) Camino preferido: structured outputs nativos del SDK (beta) -> JSON garantizado por schema.
 * 2) Fallback portable: instrucción + JSON.parse + 1 reintento (sirve en cualquier modelo/versión).
 */
export async function mapIdea(env: Env, idea: string): Promise<MapResult> {
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY })

  try {
    const msg = await client.beta.messages.parse({
      model: MAP_MODEL,
      max_tokens: 400,
      system: MAP_SYSTEM,
      messages: [{ role: "user", content: idea }],
      output_format: betaZodOutputFormat(MapApiSchema),
    })
    if (msg.parsed_output) return clampMap(msg.parsed_output)
  } catch {
    // Si el endpoint/modelo no soporta structured outputs, caemos al fallback.
  }

  return mapIdeaFallback(client, idea)
}

async function mapIdeaFallback(client: Anthropic, idea: string): Promise<MapResult> {
  const sys = `${MAP_SYSTEM}
Respondé ÚNICAMENTE con un objeto JSON válido (sin texto extra, sin markdown) con estas claves:
occupation_keywords (string[]), age_min (int), age_max (int), area ("urbano"|"rural"|null), interest_keywords (string[]).`
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await client.messages.create({
      model: MAP_MODEL,
      max_tokens: 400,
      system: sys,
      messages: [{ role: "user", content: idea }],
    })
    const text = res.content.find((b) => b.type === "text")?.text ?? ""
    const start = text.indexOf("{")
    const end = text.lastIndexOf("}")
    if (start !== -1 && end !== -1) {
      try {
        return clampMap(MapApiSchema.parse(JSON.parse(text.slice(start, end + 1))))
      } catch {
        // reintenta una vez
      }
    }
  }
  throw new Error("map_parse_failed")
}

const NARRATE_SYSTEM = `Sos un analista de mercado salvadoreño. Te paso conteos REALES (de una base de datos)
y personas de muestra. Redactá un resumen en español salvadoreño simple, máximo 150 palabras.
REGLA ABSOLUTA: los números que te paso son los ÚNICOS válidos. NO inventes, NO estimes, NO redondees,
NO cambies ninguna cantidad. Si un número es 0, decilo. Es dimensionamiento de mercado, no predicción de demanda.`

export async function narrate(
  env: Env,
  payload: { total: number; breakdown: unknown; samples: unknown },
): Promise<string> {
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY })
  const res = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 500,
    system: [{ type: "text", text: NARRATE_SYSTEM, cache_control: { type: "ephemeral" } }],
    messages: [
      {
        role: "user",
        content: `Conteos reales y muestras (JSON):\n${JSON.stringify(payload)}\n\nRedactá el resumen.`,
      },
    ],
  })
  return res.content.find((b) => b.type === "text")?.text ?? ""
}
