import { useTranslation } from "react-i18next"
import { signOut } from "@/lib/auth-client"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { LanguageSwitcher } from "@/components/language-switcher"
import { LogOutIcon } from "lucide-react"

interface SiteHeaderProps {
  title?: string
  user?: { name: string; email: string }
}

export function SiteHeader({ title = "nemotron Atlas", user }: SiteHeaderProps) {
  const { t } = useTranslation()
  return (
    <header className="flex h-16 shrink-0 items-center gap-2 border-b">
      <div className="flex w-full items-center gap-1 px-4 lg:gap-2 lg:px-6">
        <SidebarTrigger className="-ml-1" />
        <Separator
          orientation="vertical"
          className="mx-2 h-4 data-vertical:self-auto"
        />
        <h1 className="text-base font-medium">{title}</h1>
        <div className="ml-auto flex items-center gap-3">
          <LanguageSwitcher />
          {user?.name && (
            <span className="hidden text-sm text-muted-foreground sm:inline">
              {user.name}
            </span>
          )}
          <Button variant="outline" size="sm" onClick={() => signOut()}>
            <LogOutIcon className="size-4" />
            {t("nav.logout")}
          </Button>
        </div>
      </div>
    </header>
  )
}
