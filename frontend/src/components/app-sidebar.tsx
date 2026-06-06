import * as React from "react"
import { useTranslation } from "react-i18next"

import { NavDocuments } from "@/components/nav-documents"
import { NavMain } from "@/components/nav-main"
import { NavSecondary } from "@/components/nav-secondary"
import { NavUser } from "@/components/nav-user"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { LayoutDashboardIcon, ChartBarIcon, SearchIcon, DatabaseIcon, FileChartColumnIcon } from "lucide-react"

const FALLBACK_USER = {
  name: "Invitado",
  email: "sin-sesion@nemotron.dev",
}

function useNavData() {
  const { t } = useTranslation()
  return {
    navMain: [
      {
        title: t("nav.marketAnalysis"),
        url: "/",
        icon: <ChartBarIcon />,
      },
      {
        title: t("nav.dashboardStats"),
        url: "/dashboard",
        icon: <LayoutDashboardIcon />,
      },
    ],
    navSecondary: [
      {
        title: t("nav.backToHome"),
        url: "/",
        icon: <SearchIcon />,
      },
    ],
    documents: [
      {
        name: t("nav.censusStats"),
        url: "/dashboard",
        icon: <DatabaseIcon />,
      },
      {
        name: t("nav.aiAnalysis"),
        url: "/",
        icon: <FileChartColumnIcon />,
      },
    ],
  }
}

export function AppSidebar({
  user,
  ...props
}: React.ComponentProps<typeof Sidebar> & {
  user?: { name: string; email: string }
}) {
  const data = useNavData()
  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              className="data-[slot=sidebar-menu-button]:p-1.5!"
              render={<a href="/" />}
            >
              <DatabaseIcon className="size-5!" />
              <span className="text-base font-semibold">nemotron Atlas</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={data.navMain} />
        <NavDocuments items={data.documents} />
        <NavSecondary items={data.navSecondary} className="mt-auto" />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={user ?? FALLBACK_USER} />
      </SidebarFooter>
    </Sidebar>
  )
}
