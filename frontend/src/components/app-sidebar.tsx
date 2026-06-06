"use client"

import * as React from "react"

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

const data = {
  user: {
    name: "Usuario Nemotron",
    email: "atlas@nemotron.dev",
    avatar: "/avatars/shadcn.jpg",
  },
  navMain: [
    {
      title: "Análisis de Mercado",
      url: "/",
      icon: (
        <ChartBarIcon
        />
      ),
    },
    {
      title: "Dashboard Stats",
      url: "/dashboard",
      icon: (
        <LayoutDashboardIcon
        />
      ),
    },
  ],
  navSecondary: [
    {
      title: "Volver a inicio",
      url: "/",
      icon: (
        <SearchIcon
        />
      ),
    },
  ],
  documents: [
    {
      name: "Estadísticas Censo",
      url: "/dashboard",
      icon: (
        <DatabaseIcon
        />
      ),
    },
    {
      name: "Análisis IA",
      url: "/",
      icon: (
        <FileChartColumnIcon
        />
      ),
    },
  ],
}
export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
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
        <NavUser user={data.user} />
      </SidebarFooter>
    </Sidebar>
  )
}
