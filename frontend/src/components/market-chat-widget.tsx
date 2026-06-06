import { useEffect, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import {
  MessageCircleIcon,
  SendIcon,
  SparklesIcon,
  XIcon,
} from "lucide-react"

import { analyze, type AnalyzeResponse } from "@/lib/api"
import { useChatWidget } from "@/lib/chat-widget"
import { cn } from "@/lib/utils"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { Bar, BarChart, CartesianGrid, XAxis } from "recharts"

const AGE_ORDER = ["0-17", "18-25", "26-35", "36-50", "51+"]

interface UserMessage {
  id: string
  role: "user"
  text: string
}

interface AssistantTextMessage {
  id: string
  role: "assistant"
  kind: "text"
  text: string
}

interface AssistantResultMessage {
  id: string
  role: "assistant"
  kind: "result"
  result: AnalyzeResponse
}

type ChatMessage = UserMessage | AssistantTextMessage | AssistantResultMessage

function uid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36)
}

function AssistantAvatar() {
  return (
    <Avatar className="size-8 shrink-0 border bg-primary/10">
      <AvatarFallback className="bg-transparent text-primary">
        <SparklesIcon className="size-4" />
      </AvatarFallback>
    </Avatar>
  )
}

const ageChartConfig = {
  count: { label: "", color: "var(--primary)" },
} satisfies ChartConfig

function ResultMessage({ result }: { result: AnalyzeResponse }) {
  const { t } = useTranslation()
  const topDepts = [...result.breakdown.byDepartment]
    .sort((a, b) => b.count - a.count)
    .slice(0, 3)
  const ageBands = [...result.breakdown.byAgeBand].sort(
    (a, b) => AGE_ORDER.indexOf(a.key) - AGE_ORDER.indexOf(b.key)
  )

  return (
    <div className="space-y-3">
      <div>
        <p className="text-xs text-muted-foreground">{t("chat.marketSize")}</p>
        <p className="text-3xl font-semibold tracking-tight tabular-nums">
          {result.total.toLocaleString()}
        </p>
      </div>

      <p className="text-sm leading-relaxed whitespace-pre-wrap">
        {result.summary}
      </p>

      {topDepts.length > 0 && (
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground">
            {t("chat.topDepartments")}
          </p>
          {topDepts.map((d) => (
            <div
              key={d.key}
              className="flex justify-between text-sm tabular-nums"
            >
              <span className="truncate">{d.key}</span>
              <span className="font-medium">{d.count.toLocaleString()}</span>
            </div>
          ))}
        </div>
      )}

      {ageBands.length > 0 && (
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground">
            {t("chat.ageBands")}
          </p>
          <ChartContainer
            config={ageChartConfig}
            className="h-[150px] w-full"
          >
            <BarChart
              data={ageBands}
              margin={{ top: 4, right: 4, left: 4, bottom: 0 }}
            >
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="key"
                tickLine={false}
                axisLine={false}
                tickMargin={6}
                fontSize={10}
              />
              <ChartTooltip
                cursor={false}
                content={<ChartTooltipContent indicator="dot" hideLabel />}
              />
              <Bar dataKey="count" fill="var(--color-count)" radius={4} />
            </BarChart>
          </ChartContainer>
        </div>
      )}
    </div>
  )
}

export function MarketChatWidget() {
  const { t } = useTranslation()
  const { open, setOpen, toggle } = useChatWidget()

  const suggestions = t("chat.suggestions", {
    returnObjects: true,
  }) as string[]

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "greeting",
      role: "assistant",
      kind: "text",
      text: t("chat.greeting"),
    },
  ])
  const [input, setInput] = useState("")
  const [loading, setLoading] = useState(false)

  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, loading, open])

  async function send(text: string) {
    const idea = text.trim()
    if (!idea || loading) return

    setInput("")
    setMessages((prev) => [
      ...prev,
      { id: uid(), role: "user", text: idea },
    ])
    setLoading(true)

    try {
      const result = await analyze({ idea })
      setMessages((prev) => [
        ...prev,
        { id: uid(), role: "assistant", kind: "result", result },
      ])
    } catch (e) {
      const msg = e instanceof Error ? e.message : "error"
      const errorText =
        msg === "unauthorized" ? t("chat.errorAuth") : t("chat.error")
      setMessages((prev) => [
        ...prev,
        { id: uid(), role: "assistant", kind: "text", text: errorText },
      ])
    } finally {
      setLoading(false)
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    void send(input)
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      void send(input)
    }
  }

  return (
    <>
      {open && (
        <Card
          className={cn(
            "fixed z-50 flex flex-col overflow-hidden p-0 shadow-xl",
            "inset-x-3 bottom-3 top-3",
            "sm:inset-auto sm:bottom-24 sm:right-6 sm:top-auto sm:h-[600px] sm:w-[400px]"
          )}
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b bg-card px-4 py-3">
            <div className="flex items-center gap-2">
              <SparklesIcon className="size-4 text-primary" />
              <span className="text-sm font-semibold">{t("chat.title")}</span>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="size-7"
              onClick={() => setOpen(false)}
              aria-label={t("chat.close")}
            >
              <XIcon className="size-4" />
            </Button>
          </div>

          {/* Conversation */}
          <div
            ref={scrollRef}
            className="flex-1 space-y-4 overflow-x-hidden overflow-y-auto px-4 py-4"
          >
            {messages.map((m) =>
              m.role === "user" ? (
                <div key={m.id} className="flex justify-end">
                  <div className="max-w-[85%] rounded-lg rounded-br-sm bg-primary px-3 py-2 text-sm text-primary-foreground">
                    {m.text}
                  </div>
                </div>
              ) : (
                <div key={m.id} className="flex min-w-0 gap-2">
                  <AssistantAvatar />
                  <div
                    className={cn(
                      "min-w-0 rounded-lg rounded-bl-sm bg-muted px-3 py-2 text-sm",
                      m.kind === "result" ? "flex-1" : "max-w-[85%]"
                    )}
                  >
                    {m.kind === "result" ? (
                      <ResultMessage result={m.result} />
                    ) : (
                      <p className="leading-relaxed whitespace-pre-wrap">
                        {m.text}
                      </p>
                    )}
                  </div>
                </div>
              )
            )}

            {loading && (
              <div className="flex gap-2">
                <AssistantAvatar />
                <div className="w-[85%] space-y-2 rounded-lg rounded-bl-sm bg-muted px-3 py-2">
                  <Skeleton className="h-6 w-24" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-4/5" />
                </div>
              </div>
            )}

            {/* Suggestions (only before first analysis) */}
            {messages.length === 1 && !loading && (
              <div className="flex flex-wrap gap-2 pl-10">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => void send(s)}
                    className="rounded-full border bg-background px-3 py-1 text-xs text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={handleSubmit}
            className="flex items-end gap-2 border-t bg-card px-3 py-3"
          >
            <Textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={t("chat.placeholder")}
              disabled={loading}
              rows={1}
              className="max-h-28 min-h-9 resize-none"
            />
            <Button
              type="submit"
              size="icon"
              className="size-9 shrink-0"
              disabled={loading || !input.trim()}
              aria-label={t("chat.send")}
            >
              <SendIcon className="size-4" />
            </Button>
          </form>
        </Card>
      )}

      {/* Floating toggle button */}
      <Button
        type="button"
        size="icon"
        onClick={toggle}
        aria-label={open ? t("chat.close") : t("chat.title")}
        className={cn(
          "fixed bottom-6 right-6 z-50 size-14 rounded-full shadow-lg",
          open && "max-sm:hidden",
        )}
      >
        {open ? (
          <XIcon className="size-6" />
        ) : (
          <MessageCircleIcon className="size-6" />
        )}
      </Button>
    </>
  )
}
