import type { ReactNode } from "react"
import { AppSidebar } from "@/components/app-sidebar"
import { SiteHeader } from "@/components/site-header"
import { MarketChatWidget } from "@/components/market-chat-widget"
import { ChatWidgetProvider } from "@/lib/chat-widget"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"

export interface ShellUser {
  name: string
  email: string
}

interface AppShellProps {
  title?: string
  user?: ShellUser
  children: ReactNode
}

export function AppShell({ title, user, children }: AppShellProps) {
  return (
    <ChatWidgetProvider>
      <SidebarProvider>
        <AppSidebar user={user} />
        <SidebarInset>
          <SiteHeader title={title} user={user} />
          <div className="flex flex-1 flex-col gap-8 p-6 lg:p-8">{children}</div>
        </SidebarInset>
      </SidebarProvider>
      <MarketChatWidget />
    </ChatWidgetProvider>
  )
}
