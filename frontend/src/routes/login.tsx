import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useEffect } from "react"
import { useSession } from "@/lib/auth-client"
import { useTranslation } from "react-i18next"
import { LoginForm } from "@/components/login-form"
import { Skeleton } from "@/components/ui/skeleton"
import { LanguageSwitcher } from "@/components/language-switcher"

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
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 p-6">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <div className="flex items-center justify-between">
          <span className="text-lg font-semibold tracking-tight">
            nemotron Atlas
          </span>
          <LanguageSwitcher />
        </div>
        <LoginForm />
        <p className="text-center text-xs text-muted-foreground">
          {t("analysis.disclaimer")}
        </p>
      </div>
    </main>
  )
}
