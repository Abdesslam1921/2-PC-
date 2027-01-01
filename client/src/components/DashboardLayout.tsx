import { useAuth } from "@/_core/hooks/useAuth";
import { isAiUiEnabled } from "@/lib/runtimeFlags";
import { BrandLockup } from "@/components/BrandLockup";
import { DashboardLayoutSkeleton } from "@/components/DashboardLayoutSkeleton";
import { StoreSwitcher } from "@/components/StoreSwitcher";
import FloatingChatbot from "@/components/FloatingChatbot";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Bell,
  ChevronLeft,
  CircleHelp,
  CircleDollarSign,
  Cable,
  Truck,
  LayoutDashboard,
  BadgePercent,
  LayoutTemplate,
  LogIn,
  LogOut,
  Menu,
  FolderTree,
  Package,
  PhoneCall,
  PanelsTopLeft,
  Settings,
  ShoppingBag,
  Sparkles,
  Store,
  WandSparkles,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { useLocation, useSearch } from "wouter";
import { toast } from "sonner";
import { useLanguage } from "@/i18n/LanguageContext";
import { LanguageSwitcher } from "@/i18n/LanguageSwitcher";

type NavSubItem = {
  label: string;
  to: string;
  /** Whether this sub-item is the active one for the current query. */
  match: (params: URLSearchParams) => boolean;
};

type NavSubEntry = NavSubItem | { label: string; section: true };

type DashboardNavItem = {
  icon: LucideIcon;
  label: string;
  path: string;
  subs?: NavSubEntry[];
};

const kindOf = (params: URLSearchParams) => params.get("kind");

export const dashboardNavigation: DashboardNavItem[] = [
  { icon: LayoutDashboard, label: "shell.dash.nav.overview", path: "/dashboard" },
  {
    icon: Package,
    label: "shell.dash.nav.products",
    path: "/products",
    subs: [
      {
        label: "shell.dash.nav.products.general",
        to: "/products",
        match: params => {
          const kind = kindOf(params);
          return kind !== "physical" && kind !== "digital";
        },
      },
      {
        label: "shell.dash.nav.products.physical",
        to: "/products?kind=physical",
        match: params => kindOf(params) === "physical",
      },
      {
        label: "shell.dash.nav.products.digital",
        to: "/products?kind=digital",
        match: params => kindOf(params) === "digital",
      },
      { label: "shell.dash.nav.products.create.section", section: true },
      {
        label: "shell.dash.nav.products.create.physical",
        to: "/products/create",
        match: params => kindOf(params) !== "digital",
      },
      {
        label: "shell.dash.nav.products.create.digital",
        to: "/products/create?kind=digital",
        match: params => kindOf(params) === "digital",
      },
    ],
  },
  { icon: FolderTree, label: "shell.dash.nav.categories", path: "/categories" },
  {
    icon: BadgePercent,
    label: "shell.dash.nav.offers",
    path: "/offers",
    subs: [
      {
        label: "shell.dash.nav.offers.general",
        to: "/offers",
        match: params => {
          const tab = params.get("tab");
          return !tab || tab === "all";
        },
      },
      {
        label: "shell.dash.nav.offers.bundles",
        to: "/offers?tab=bundle",
        match: params => params.get("tab") === "bundle",
      },
      {
        label: "shell.dash.nav.offers.quantity",
        to: "/offers?tab=quantity",
        match: params => params.get("tab") === "quantity",
      },
      {
        label: "shell.dash.nav.offers.upsell",
        to: "/offers?tab=upsell",
        match: params => params.get("tab") === "upsell",
      },
    ],
  },
  { icon: Truck, label: "shell.dash.nav.delivery", path: "/delivery" },
  { icon: Cable, label: "shell.dash.nav.connecteurs", path: "/connecteurs" },
  { icon: PhoneCall, label: "shell.dash.nav.callCenter", path: "/call-center" },
  { icon: PanelsTopLeft, label: "shell.dash.nav.funnels", path: "/funnels" },
  { icon: LayoutTemplate, label: "shell.dash.nav.templates", path: "/templates" },
  {
    icon: ShoppingBag,
    label: "shell.dash.nav.orders",
    path: "/orders",
    subs: [
      {
        label: "shell.dash.nav.orders.general",
        to: "/orders",
        match: params => {
          const scope = params.get("scope");
          return scope !== "mine" && scope !== "abandoned";
        },
      },
      {
        label: "shell.dash.nav.orders.mine",
        to: "/orders?scope=mine",
        match: params => params.get("scope") === "mine",
      },
      {
        label: "shell.dash.nav.orders.abandoned",
        to: "/orders?scope=abandoned",
        match: params => params.get("scope") === "abandoned",
      },
    ],
  },
  { icon: Truck, label: "shell.dash.nav.proship", path: "/for-ship" },
  {
    icon: CircleDollarSign,
    label: "shell.dash.nav.profitability",
    path: "/profitability",
  },
  { icon: WandSparkles, label: "shell.dash.nav.mediaBuying", path: "/media-buying" },
  { icon: Sparkles, label: "shell.dash.nav.aiAnalytics", path: "/ai-analytics" },
  { icon: Users, label: "shell.dash.nav.customers", path: "/customers" },
];

const navigationGroups: Array<{ title: string; paths: string[] }> = [
  { title: "shell.dash.group.overview", paths: ["/dashboard"] },
  {
    title: "shell.dash.group.sales",
    paths: ["/orders"],
  },
  {
    title: "shell.dash.group.catalog",
    paths: [
      "/products",
      "/categories",
      "/offers",
      "/call-center",
      "/profitability",
      "/connecteurs",
    ],
  },
  {
    title: "shell.dash.group.growth",
    paths: [
      "/customers",
      "/delivery",
      "/for-ship",
      "/funnels",
      "/templates",
      "/media-buying",
      "/ai-analytics",
    ],
  },
];

const dashboardTabs = [
  { label: "shell.dash.tab.orders", path: "/orders" },
  { label: "shell.dash.tab.products", path: "/products" },
  { label: "shell.dash.tab.createProduct", path: "/products/create" },
  { label: "shell.dash.tab.categories", path: "/categories" },
  { label: "shell.dash.tab.offers", path: "/offers" },
  { label: "shell.dash.tab.callCenter", path: "/call-center" },
  { label: "shell.dash.tab.profitability", path: "/profitability" },
  { label: "shell.dash.tab.apps", path: "/connecteurs" },
  { label: "shell.dash.tab.home", path: "/dashboard" },
] as const;

function DashboardTabs({
  location,
  setLocation,
}: {
  location: string;
  setLocation: (path: string) => void;
}) {
  const { t } = useLanguage();
  return (
    <nav aria-label={t("shell.dash.tabs.label")} className="dash-tabs">
      {dashboardTabs.map(tab => {
        const active =
          tab.path === "/products"
            ? location === "/products"
            : tab.path === "/products/create"
              ? location === "/products/create"
              : tab.path === "/connecteurs"
                ? location === "/connecteurs" ||
                  location.startsWith("/connecteurs/")
                : location === tab.path;
        return (
          <button
            key={`${tab.label}-${tab.path}`}
            type="button"
            onClick={() => setLocation(tab.path)}
            className={`dash-tab ${active ? "is-active" : ""}`}
          >
            {t(tab.label)}
          </button>
        );
      })}
    </nav>
  );
}

function UserAccount({ mobile = false }: { mobile?: boolean }) {
  const { t } = useLanguage();
  const { user, loading, logout } = useAuth();
  const [, setLocation] = useLocation();

  if (loading) {
    return (
      <div className="h-11 w-full animate-pulse rounded-2xl bg-[#EDEEE8]" />
    );
  }

  if (!user) {
    return (
      <button
        onClick={() => setLocation("/login")}
        className="btn-press flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand-strong)] px-4 py-3 text-sm font-bold text-white hover:bg-[#063528]"
      >
        <LogIn className="size-4" />
        {t("shell.dash.account.login")}
      </button>
    );
  }

  const initial =
    user.name?.trim().charAt(0) || t("common.avatarFallback");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className={`flex w-full items-center gap-3 rounded-2xl border border-transparent bg-white p-2 text-start transition duration-200 hover:border-[#DCE7E0] hover:bg-[#F6FAF7] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] ${mobile ? "shadow-soft" : ""}`}
        >
          <Avatar className="size-9 rounded-xl border border-[#E3EDE7]">
            <AvatarFallback className="rounded-xl bg-[var(--brand-soft)] text-xs font-extrabold text-[var(--brand)]">
              {initial}
            </AvatarFallback>
          </Avatar>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold text-[#1F2A25]">
              {user.name || t("shell.dash.account.fallbackName")}
            </span>
            <span className="mt-0.5 block truncate text-[11px] text-[#8A938D]">
              {user.email || t("shell.dash.account.fallbackEmail")}
            </span>
          </span>
          <ChevronLeft className="size-4 shrink-0 text-[#A7AFA9]" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-60 rounded-2xl border-[#E7E9E2] p-2 shadow-lift"
      >
        <DropdownMenuLabel className="px-2 py-2 text-xs font-bold text-[#8A938D]">
          {t("shell.dash.account.label")}
        </DropdownMenuLabel>
        <DropdownMenuItem
          onClick={() => setLocation("/settings")}
          className="cursor-pointer rounded-xl py-2.5 text-sm font-medium"
        >
          <Settings className="ms-2 size-4 text-[var(--brand)]" />
          {t("shell.dash.account.profileSettings")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={logout}
          className="cursor-pointer rounded-xl py-2.5 text-sm font-medium text-[#C0492F] focus:text-[#C0492F]"
        >
          <LogOut className="ms-2 size-4" />
          {t("shell.dash.account.logout")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function NavigationLinks({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useLanguage();
  const [location, setLocation] = useLocation();
  const params = new URLSearchParams(useSearch());
  const go = (to: string) => {
    setLocation(to);
    onNavigate?.();
  };
  const renderItem = (item: DashboardNavItem) => {
    const active =
      item.path === "/connecteurs"
        ? location === "/connecteurs" || location.startsWith("/connecteurs/")
        : location === item.path;
    const Icon = item.icon;
    return (
      <button
        key={item.path}
        onClick={() => go(item.path)}
        aria-current={active ? "page" : undefined}
        className={`group relative flex w-full items-center justify-end gap-2 rounded-xl px-2.5 py-1.5 text-start text-[12.5px] font-bold transition duration-200 active:scale-[0.98] ${active ? "bg-[var(--brand-soft)] text-[var(--brand-strong)]" : "text-[#5D6862] hover:bg-[#F2F4EF] hover:text-[#1F2A25]"}`}
      >
        {active && (
          <span className="absolute inset-y-2 end-0 w-[3px] rounded-full bg-[var(--brand)]" />
        )}
        <span className="min-w-0 flex-1 truncate">{t(item.label)}</span>
        <Icon
          className={`size-3.5 shrink-0 transition ${active ? "text-[var(--brand)]" : "text-[#9AA49E] group-hover:text-[var(--brand)]"}`}
        />
      </button>
    );
  };
  /**
   * Sub-navigation stays collapsed until its main section is opened, so the
   * section's sub-tabs only appear once you are on (or click) its main tab.
   */
  const isSectionOpen = (item: DashboardNavItem) =>
    location === item.path || location.startsWith(`${item.path}/`);
  const renderSubs = (item: DashboardNavItem) => {
    if (!item.subs?.length || !isSectionOpen(item)) return null;
    return (
      <div className="dash-subnav">
        {item.subs.map(sub => {
          if ("section" in sub) {
            return (
              <p key={sub.label} className="dash-subnav-heading">
                {t(sub.label)}
              </p>
            );
          }
          const subPath = sub.to.split("?")[0];
          const active = location === subPath && sub.match(params);
          return (
            <button
              key={sub.to}
              type="button"
              onClick={() => go(sub.to)}
              aria-current={active ? "page" : undefined}
              className={`dash-subnav-link ${active ? "is-active" : ""}`}
            >
              <span className="min-w-0 flex-1 truncate">{t(sub.label)}</span>
            </button>
          );
        })}
      </div>
    );
  };
  const aiEnabled = isAiUiEnabled();
  const aiOnlyPaths = new Set(["/media-buying", "/ai-analytics"]);
  return (
    <nav aria-label={t("shell.dash.nav.main")} className="space-y-1">
      {navigationGroups.map(group => (
        <div key={group.title}>
          <p
            className={`px-3 pb-2 text-[10px] font-extrabold tracking-[0.12em] text-[#A7AFA9] ${group.title === "shell.dash.group.growth" ? "dash-rest-label" : ""}`}
          >
            {group.title === "shell.dash.group.growth"
              ? t("shell.dash.group.rest")
              : t(group.title)}
          </p>
          <div className="space-y-0.5">
            {group.paths.map(path => {
              if (!aiEnabled && aiOnlyPaths.has(path)) return null;
              const item = dashboardNavigation.find(
                entry => entry.path === path
              );
              if (!item) return null;
              return (
                <div key={item.path}>
                  {renderItem(item)}
                  {renderSubs(item)}
                </div>
              );
            })}
          </div>
        </div>
      ))}
      <div className="border-t border-[#EDEEE8] pt-4">
        <button
          onClick={() => go("/settings")}
          aria-current={location === "/settings" ? "page" : undefined}
          className={`group relative flex w-full items-center justify-end gap-2 rounded-xl px-2.5 py-1.5 text-start text-[12.5px] font-bold transition duration-200 active:scale-[0.98] ${location === "/settings" ? "bg-[var(--brand-soft)] text-[var(--brand-strong)]" : "text-[#5D6862] hover:bg-[#F2F4EF] hover:text-[#1F2A25]"}`}
        >
          {location === "/settings" && (
            <span className="absolute inset-y-2 end-0 w-[3px] rounded-full bg-[var(--brand)]" />
          )}
          <span className="min-w-0 flex-1 truncate">
            {t("shell.dash.page.settings")}
          </span>
          <Settings
            className={`size-3.5 shrink-0 transition ${location === "/settings" ? "text-[var(--brand)]" : "text-[#9AA49E] group-hover:text-[var(--brand)]"}`}
          />
        </button>
      </div>
    </nav>
  );
}

function SidebarContent({
  onNavigate,
  mobile = false,
}: {
  onNavigate?: () => void;
  mobile?: boolean;
}) {
  const { t } = useLanguage();
  return (
    <div className="flex h-full flex-col">
      <div className="dash-side-pills">
        <button type="button" className="dash-side-pill is-active">
          {t("shell.dash.sidebar.stores")}
        </button>
        <button
          type="button"
          className="dash-side-pill"
          title={t("shell.dash.sidebar.openStoreTitle")}
          onClick={() => {
            window.open("/store", "_blank", "noopener,noreferrer");
            onNavigate?.();
          }}
        >
          <Store className="size-3" />
          {t("shell.dash.sidebar.storeName")}
        </button>
      </div>
      <div className="dashboard-nav-scrollbar min-h-0 flex-1 overflow-y-auto px-2 py-2">
        <NavigationLinks onNavigate={onNavigate} />
      </div>
      <div className="dash-pro">
        <p>{t("shell.dash.sidebar.proUpgrade")}</p>
        <button type="button">{t("shell.dash.sidebar.pro")}</button>
      </div>
      {mobile && (
        <div className="border-t border-[#EDEEE8] p-3">
          <UserAccount mobile={mobile} />
        </div>
      )}
    </div>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { t, locale } = useLanguage();
  const auth = useAuth({
    redirectOnUnauthenticated: true,
    redirectPath: "/login",
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [location, setLocation] = useLocation();
  const pageKey =
    dashboardNavigation.find(item => item.path === location)?.label ??
    (location === "/settings"
      ? "shell.dash.page.settings"
      : "shell.dash.page.dashboard");
  const pageName = t(pageKey);

  if (auth.loading) return <DashboardLayoutSkeleton />;
  if (!auth.user) return null;

  return (
    <div className="dash-identity min-h-screen text-[#1F2A25]">
      <div className="dash-aurora" aria-hidden="true">
        <span className="home-orb home-orb-1" />
        <span className="home-orb home-orb-2" />
        <span className="home-orb home-orb-3" />
      </div>
      <aside className="fixed inset-y-0 start-0 z-40 hidden w-[232px] border-e border-[#E7E9E2] bg-white lg:block">
        <SidebarContent />
      </aside>

      <div className="relative z-10 min-h-screen lg:ms-[232px]">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[rgba(15,118,110,0.14)] bg-[rgba(243,245,244,0.92)] px-4 backdrop-blur-xl sm:px-5">
          <div className="flex items-center gap-3">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <button
                  className="btn-press grid size-11 place-items-center rounded-xl border border-[#E5E6DE] bg-white text-[#5D6862] shadow-soft hover:border-[#C6D8CC] hover:text-[var(--brand)] lg:hidden"
                  aria-label={t("shell.dash.header.openMenu")}
                >
                  <Menu className="size-5" />
                </button>
              </SheetTrigger>
              <SheetContent
                side={locale === "ar" ? "right" : "left"}
                className="w-[min(88vw,340px)] max-w-none gap-0 border-e-0 p-0 pt-14 [&>button.right-4]:hidden [&>button.left-4]:hidden"
              >
                <SheetTitle className="sr-only">
                  {t("shell.dash.header.sheetTitle")}
                </SheetTitle>
                <SheetDescription className="sr-only">
                  {t("shell.dash.header.sheetDescription")}
                </SheetDescription>
                <SheetClose asChild>
                  <button
                    className="absolute end-3 top-3 z-10 grid size-11 place-items-center rounded-xl bg-[#F2F4EF] text-[#5D6862] transition hover:bg-[#E8EAE2]"
                    aria-label={t("shell.dash.header.closeMenu")}
                  >
                    <X className="size-4" />
                  </button>
                </SheetClose>
                <div className="dash-identity flex h-full min-h-0 flex-col">
                  <aside className="flex h-full min-h-0 flex-col">
                    <SidebarContent
                      onNavigate={() => setMobileOpen(false)}
                      mobile
                    />
                  </aside>
                </div>
              </SheetContent>
            </Sheet>
            <div className="lg:hidden">
              <BrandLockup compact />
            </div>
            <div className="hidden min-w-0 lg:block">
              <p className="truncate text-xs font-bold text-[#9AA49E]">
                {t("shell.dash.header.admin")}
              </p>
              <p className="mt-1 max-w-[240px] truncate text-sm font-extrabold text-[#1F2A25]">
                {pageName}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <StoreSwitcher />
            <button
              onClick={() => setLocation("/stores/new")}
              className="brand-shine cta-gradient flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3 py-2.5 text-[11px] font-extrabold text-white shadow-cta sm:px-4 sm:text-xs"
            >
              <Store className="size-4 shrink-0" />
              {t("shell.dash.header.createStore")}
            </button>
            <button
              onClick={() =>
                toast.info(t("shell.dash.header.toast.help"))
              }
              className="hidden items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-[#66716B] transition hover:bg-white hover:text-[#1F2A25] sm:flex"
            >
              <CircleHelp className="size-4" />
              {t("shell.dash.header.help")}
            </button>
            <button
              onClick={() =>
                toast.info(t("shell.dash.header.toast.noNotifications"))
              }
              className="btn-press relative grid size-10 place-items-center rounded-xl border border-[#E5E6DE] bg-white text-[#5D6862] shadow-soft hover:border-[#C6D8CC] hover:text-[var(--brand)]"
              aria-label={t("shell.dash.header.notifications")}
            >
              <Bell className="size-[18px]" />
              <span className="notif-ping absolute end-2 top-2 size-1.5 rounded-full bg-[var(--warm)]" />
            </button>
            <LanguageSwitcher compact />
            <div className="hidden w-48 shrink-0 sm:block">
              <UserAccount />
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-none overflow-x-hidden px-4 py-4 sm:px-5 lg:px-6">
          <DashboardTabs location={location} setLocation={setLocation} />
          {children}
        </main>
      </div>
      <FloatingChatbot audience="owner" />
    </div>
  );
}