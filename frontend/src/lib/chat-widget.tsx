import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react"

interface ChatWidgetContextValue {
  open: boolean
  setOpen: (open: boolean) => void
  toggle: () => void
}

const ChatWidgetContext = createContext<ChatWidgetContextValue | null>(null)

export function ChatWidgetProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)

  const toggle = useCallback(() => setOpen((prev) => !prev), [])

  const value = useMemo<ChatWidgetContextValue>(
    () => ({ open, setOpen, toggle }),
    [open, toggle]
  )

  return (
    <ChatWidgetContext.Provider value={value}>
      {children}
    </ChatWidgetContext.Provider>
  )
}

export function useChatWidget(): ChatWidgetContextValue {
  const ctx = useContext(ChatWidgetContext)
  if (!ctx) {
    throw new Error("useChatWidget must be used within a ChatWidgetProvider")
  }
  return ctx
}
