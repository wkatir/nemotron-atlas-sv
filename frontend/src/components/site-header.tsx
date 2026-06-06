import { useTranslation } from "react-i18next"
import { LogOutIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { LanguageSwitcher } from "@/components/language-switcher"
import { ThemeSwitcher } from "@/components/theme-switcher"
import { signOut } from "@/lib/auth-client"

interface SiteHeaderProps {
  title?: string
  user?: { name: string; email: string }
}

export function SiteHeader({ title = "nemotron Atlas", user }: SiteHeaderProps) {
  const { t } = useTranslation()

  return (
    <header className="flex h-16 shrink-0 items-center gap-2 border-b">
      <div className="flex w-full items-center gap-2 px-4 lg:px-6">
        <SidebarTrigger className="-ml-1" />
        <Separator
          orientation="vertical"
          className="mx-1 h-4 data-vertical:self-auto"
        />
        <h1 className="text-base font-medium">{title}</h1>

        <div className="ml-auto flex items-center gap-1">
          {user && (
            <span className="mr-1 hidden text-sm text-muted-foreground sm:inline">
              {user.name}
            </span>
          )}
          <LanguageSwitcher />
          <ThemeSwitcher />
          <Button
            variant="ghost"
            size="icon"
            className="size-8"
            onClick={() => void signOut()}
            aria-label={t("nav.logout")}
          >
            <LogOutIcon className="size-4" />
          </Button>
        </div>
      </div>
    </header>
  )
}
