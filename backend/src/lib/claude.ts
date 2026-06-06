import Anthropic from "@anthropic-ai/sdk"
import { z } from "zod"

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

// 1) MAPEO con Haiku — structured output (NO prefilling).
export async function mapIdea(env: Env, idea: string): Promise<MapResult> {
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY })
  // Opción preferida: structured outputs nativos.
  // Si tu SDK no expone messages.parse/output_config, caé al fallback de abajo.
  const res = await client.messages.create({
    model: "claude-haiku-4-5",
    max_tokens: 400,
    system: MAP_SYSTEM,
    // @ts-expect-error según versión del SDK: output_config es el parámetro canónico
    output_config: {
      format: {
        type: "json_schema",
        schema: {
          type: "object",
          additionalProperties: false,
          required: ["occupation_keywords", "age_min", "age_max", "area", "interest_keywords"],
          properties: {
            occupation_keywords: { type: "array", items: { type: "string" } },
            age_min: { type: "integer" },
            age_max: { type: "integer" },
            area: { type: ["string", "null"], enum: ["urbano", "rural", null] },
            interest_keywords: { type: "array", items: { type: "string" } },
          },
        },
      },
    },
    messages: [{ role: "user", content: idea }],
  })
  const text = res.content.find((b) => b.type === "text")?.text ?? "{}"
  return MapSchema.parse(JSON.parse(text))
}

// Fallback si tu SDK no soporta structured outputs: instrucción + parse + 1 reintento.
// (Pedí "respondé SOLO con JSON {...}", parseá con JSON.parse en try/catch, reintentá una vez, luego 422.)

const NARRATE_SYSTEM = `Sos un analista de mercado salvadoreño. Te paso conteos REALES (de una base de datos)
y personas de muestra. Redactá un resumen en español salvadoreño simple, máximo 150 palabras.
REGLA ABSOLUTA: los números que te paso son los ÚNICOS válidos. NO inventes, NO estimes, NO redondees,
NO cambies ninguna cantidad. Si un número es 0, decilo. Es dimensionamiento de mercado, no predicción de demanda.`

// 2) NARRACIÓN con Sonnet — system como array de bloques con cache_control.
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
