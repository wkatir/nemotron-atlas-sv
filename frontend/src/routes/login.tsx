import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useEffect } from "react"
import { useSession } from "@/lib/auth-client"
import { useTranslation } from "react-i18next"
import { LoginForm } from "@/components/login-form"
import { LanguageSwitcher } from "@/components/language-switcher"
import { ThemeSwitcher } from "@/components/theme-switcher"
import { Skeleton } from "@/components/ui/skeleton"
import { DatabaseIcon } from "lucide-react"

export const Route = createFileRoute("/login")({
  component: Login,
})

function Login() {
  const { t } = useTranslation()
  const { data: session, isPending } = useSession()
  const navigate = useNavigate()

  useEffect(() => {
    if (!isPending && session) {
      navigate({ to: "/" })
    }
  }, [session, isPending, navigate])

  if (isPending || session) {
    return (
      <main className="flex min-h-svh items-center justify-center p-6">
        <Skeleton className="h-[420px] w-full max-w-sm" />
      </main>
    )
  }

  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 bg-muted p-6 md:p-10">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <div className="flex items-center justify-between">
          <a href="/" className="flex items-center gap-2 font-semibold">
            <DatabaseIcon className="size-5" />
            <span>nemotron Atlas</span>
          </a>
          <div className="flex items-center gap-1">
            <LanguageSwitcher />
            <ThemeSwitcher />
          </div>
        </div>
        <div className="space-y-1 text-center">
          <p className="text-sm font-medium">{t("app.tagline")}</p>
          <p className="text-xs text-muted-foreground">{t("app.purpose")}</p>
        </div>
        <LoginForm />
        <p className="text-balance text-center text-xs text-muted-foreground">
          {t("analysis.disclaimer")}
        </p>
      </div>
    </main>
  )
}
