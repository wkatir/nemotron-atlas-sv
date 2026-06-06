import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { GlobeIcon, CheckIcon } from "lucide-react"

const languages = [
  { code: "es", label: "Español" },
  { code: "en", label: "English" },
] as const

export function LanguageSwitcher() {
  const { i18n } = useTranslation()
  const current = i18n.language.startsWith("es") ? "es" : "en"

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="ghost" size="sm" className="gap-1.5 text-xs" />
        }
      >
        <GlobeIcon className="size-4" />
        <span className="uppercase">{current}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-32">
        {languages.map((lang) => (
          <DropdownMenuItem
            key={lang.code}
            onClick={() => void i18n.changeLanguage(lang.code)}
          >
            <span className="flex-1">{lang.label}</span>
            {current === lang.code && <CheckIcon className="size-4 text-muted-foreground" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
