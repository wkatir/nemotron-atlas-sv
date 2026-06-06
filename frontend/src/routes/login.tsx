import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useEffect, useState } from "react"
import { signIn, signUp, useSession } from "@/lib/auth-client"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"

export const Route = createFileRoute("/login")({
  component: Login,
})

function Login() {
  const { data: session, isPending } = useSession()
  const navigate = useNavigate()

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [name, setName] = useState("")
  const [isLogin, setIsLogin] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isPending && session) {
      navigate({ to: "/" })
    }
  }, [session, isPending, navigate])

  async function handleSubmit(e?: React.FormEvent) {
    if (e) e.preventDefault()
    if (!email || !password) {
      setError("Email y contraseña son requeridos")
      return
    }
    setLoading(true)
    setError(null)
    try {
      if (isLogin) {
        await signIn.email({ email, password })
        toast.success("Sesión iniciada correctamente")
      } else {
        if (!name.trim()) {
          setError("Nombre requerido para registrarte")
          setLoading(false)
          return
        }
        await signUp.email({ email, password, name: name.trim() })
        toast.success("Cuenta creada. Iniciando sesión...")
      }
      // on success, useSession will update and effect redirects
    } catch (err: any) {
      const msg = err?.message || "Error de autenticación. Verifica tus datos."
      setError(msg)
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  if (isPending) {
    return (
      <main className="container mx-auto flex min-h-svh items-center justify-center p-6">
        <Skeleton className="h-[420px] w-full max-w-sm" />
      </main>
    )
  }

  return (
    <main className="container mx-auto flex min-h-svh flex-col items-center justify-center gap-6 p-6">
      <div className="w-full max-w-sm">
        <Card>
          <CardHeader>
            <CardTitle>
              {isLogin ? "Iniciar sesión" : "Crear cuenta"}
            </CardTitle>
            <CardDescription>
              {isLogin
                ? "Accede para analizar mercados con datos del Censo 2024"
                : "Regístrate gratis para dimensionar tu mercado en El Salvador"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit}>
              <FieldGroup>
                {!isLogin && (
                  <Field>
                    <FieldLabel htmlFor="name">Nombre</FieldLabel>
                    <Input
                      id="name"
                      placeholder="Tu nombre"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required={!isLogin}
                      disabled={loading}
                    />
                  </Field>
                )}
                <Field>
                  <FieldLabel htmlFor="email">Email</FieldLabel>
                  <Input
                    id="email"
                    type="email"
                    placeholder="tu@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    disabled={loading}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="password">Contraseña</FieldLabel>
                  <Input
                    id="password"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    disabled={loading}
                  />
                </Field>
                {error && (
                  <FieldDescription className="text-destructive">
                    {error}
                  </FieldDescription>
                )}
                <Field>
                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading
                      ? "Procesando..."
                      : isLogin
                        ? "Iniciar sesión"
                        : "Registrarme"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    disabled={loading}
                    onClick={() => {
                      setIsLogin(!isLogin)
                      setError(null)
                    }}
                  >
                    {isLogin
                      ? "¿No tienes cuenta? Regístrate"
                      : "¿Ya tienes cuenta? Inicia sesión"}
                  </Button>
                </Field>
              </FieldGroup>
            </form>
          </CardContent>
        </Card>
        <p className="mt-4 text-center text-xs text-muted-foreground">
          Tus datos se protegen con Better Auth. Sesión cross-origin con el backend.
        </p>
      </div>
    </main>
  )
}
