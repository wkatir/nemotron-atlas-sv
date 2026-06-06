import { useState } from "react"
import { useTranslation } from "react-i18next"
import { cn } from "@/lib/utils"
import { signIn, signUp } from "@/lib/auth-client"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function LoginForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const { t } = useTranslation()
  const [isLogin, setIsLogin] = useState(true)
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!email || !password) {
      setError(t("auth.emailRequired"))
      return
    }
    if (!isLogin && !name.trim()) {
      setError(t("auth.nameRequired"))
      return
    }
    setError(null)
    setLoading(true)
    try {
      if (isLogin) {
        await signIn.email({ email, password })
        toast.success(t("auth.loginSuccess"))
      } else {
        await signUp.email({ email, password, name: name.trim() })
        toast.success(t("auth.signupSuccess"))
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : t("auth.authError")
      setError(msg)
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card>
        <CardHeader className="text-center">
          <CardTitle className="text-xl">
            {isLogin ? t("auth.login") : t("auth.signup")}
          </CardTitle>
          <CardDescription>
            {isLogin ? t("auth.loginDesc") : t("auth.signupDesc")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit}>
            <div className="grid gap-6">
              <div className="grid gap-4">
                {!isLogin && (
                  <div className="grid gap-2">
                    <Label htmlFor="name">{t("auth.name")}</Label>
                    <Input
                      id="name"
                      placeholder={t("auth.namePlaceholder")}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required={!isLogin}
                      disabled={loading}
                    />
                  </div>
                )}
                <div className="grid gap-2">
                  <Label htmlFor="email">{t("auth.email")}</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder={t("auth.emailPlaceholder")}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    disabled={loading}
                  />
                </div>
                <div className="grid gap-2">
                  <div className="flex items-center">
                    <Label htmlFor="password">{t("auth.password")}</Label>
                    {isLogin && (
                      <a
                        href="#"
                        className="ml-auto text-sm underline-offset-4 hover:underline"
                        tabIndex={-1}
                      >
                        {t("auth.forgotPassword")}
                      </a>
                    )}
                  </div>
                  <Input
                    id="password"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    disabled={loading}
                  />
                </div>
              </div>

              {error && (
                <p className="text-sm text-destructive text-center">{error}</p>
              )}

              <Button type="submit" className="w-full" disabled={loading}>
                {loading
                  ? t("auth.processing")
                  : isLogin
                    ? t("auth.login")
                    : t("auth.signup")}
              </Button>
            </div>

            <div className="mt-4 text-center text-sm">
              {isLogin ? t("auth.noAccountShort") : t("auth.hasAccount").split("?")[0] + "?"}{" "}
              <button
                type="button"
                className="underline underline-offset-4 hover:text-primary"
                onClick={() => {
                  setIsLogin(!isLogin)
                  setError(null)
                }}
                disabled={loading}
              >
                {isLogin ? t("auth.signup") : t("auth.login")}
              </button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
