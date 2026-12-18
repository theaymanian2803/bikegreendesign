import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Bike, ChevronDown, MapPin, Menu, ShoppingBag, UserRound } from "lucide-react";

import { useCart } from "@/lib/cart";
import { useFavorites } from "@/lib/favorites";
import { useSessionUser } from "@/hooks/use-session-user";
import { logout } from "@/lib/auth.functions";
import { getStorefrontNavigationData } from "@/integrations/turso/catalog.functions";
import { getSettings } from "@/lib/settings.functions";
import { defaultHeaderAppearance, defaultMegaMenuSettings } from "@/lib/store-settings";
import { MegaMenu } from "@/components/site/MegaMenu";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

type HeaderItem = {
  key: string;
  label: string;
  kind: "home" | "workshop" | "category";
  slug?: string;
  menuKey?: string;
};

/**
 * Keep a clicked top-level item closed through the click cooldown and the
 * destination header's mount guard: the router remounts the header under the
 * pointer and browsers fire fresh hover/focus events there.
 */
const CLICK_HOVER_COOLDOWN_MS = 600;
const MOUNT_HOVER_GUARD_MS = 250;
let suppressHover: { id: string; at: number } | null = null;

function hoverIsSuppressed(id: string, mountedAt: number): boolean {
  if (!suppressHover || suppressHover.id !== id) return false;
  const now = Date.now();
  if (
    now - suppressHover.at >= CLICK_HOVER_COOLDOWN_MS &&
    now - mountedAt >= MOUNT_HOVER_GUARD_MS
  ) {
    suppressHover = null;
    return false;
  }
  return true;
}

export function Header() {
  const { count } = useCart();
  const { count: favoriteCount } = useFavorites();
  const { data: user, refetch } = useSessionUser();
  const { data: settings } = useQuery({
    queryKey: ["store-settings"],
    queryFn: () => getSettings(),
    staleTime: 60_000,
    retry: false,
  });
  const { data: navigation } = useQuery({
    queryKey: ["storefront-navigation"],
    queryFn: () => getStorefrontNavigationData(),
    staleTime: 60_000,
    retry: false,
  });
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const mountedAtRef = useRef(Date.now());
  const locationHref = useRouterState({ select: (state) => state.location.href });

  useEffect(() => {
    const query = window.matchMedia("(min-width: 1280px)");
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) setMobileOpen(false);
    };
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    setOpenMenu(null);
  }, [locationHref]);

  useEffect(() => {
    if (!openMenu) return;
    function onPointerDown(event: PointerEvent) {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpenMenu(null);
    }
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [openMenu]);
  const categories = (navigation?.categories ?? []).filter((category) => category.count > 0);
  const appearance = settings?.headerAppearance ?? defaultHeaderAppearance;
  const megaMenuSettings = settings?.megaMenu ?? defaultMegaMenuSettings;
  const headerStyle = {
    "--pathway-header-bg": appearance.background || "var(--color-background)",
    "--pathway-nav-text": appearance.navText || "var(--color-ink)",
    "--pathway-nav-active": appearance.activeLink || "var(--color-primary)",
    "--pathway-icon-color": appearance.icon || "var(--color-ink)",
    "--pathway-logo-color": appearance.logo || "var(--color-primary)",
    "--pathway-announcement-bg": appearance.announcementBackground || "var(--color-secondary)",
    "--pathway-announcement-text":
      appearance.announcementText || "var(--color-secondary-foreground)",
    "--pathway-mega-bg": appearance.megaPanelBackground || "var(--color-background)",
    "--pathway-mega-text": appearance.megaPanelText || "var(--color-ink)",
    "--pathway-nav-font":
      appearance.navFont === "DM Sans" ? "var(--font-sans)" : "var(--font-display)",
    "--pathway-nav-size": appearance.navSize + "px",
    "--pathway-nav-tracking": appearance.navTracking + "em",
    "--pathway-nav-case": appearance.uppercase ? "uppercase" : "none",
    "--pathway-logo-size": appearance.logoSize + "px",
    "--pathway-icon-size": appearance.iconSize + "px",
  } as CSSProperties;
  const items: HeaderItem[] = [
    { key: "home", label: "Home", kind: "home" },
    ...categories.map((category, index) => ({
      key: category.slug,
      label: category.name,
      kind: "category" as const,
      slug: category.slug,
      menuKey: index === 0 ? "shop" : index === 1 ? "categories" : undefined,
    })),
    { key: "workshop", label: "Workshop", kind: "workshop" },
  ];

  async function signOut() {
    setAccountOpen(false);
    await logout();
    await refetch();
  }

  const renderItem = (item: HeaderItem, mobile = false) => {
    const className = mobile
      ? "header-nav-link flex min-h-14 items-center justify-between border-b border-border px-2 font-sans text-sm font-bold text-ink hover:text-primary"
      : "flex shrink-0 items-center gap-1 whitespace-nowrap font-sans text-[12px] font-bold uppercase tracking-[.09em] transition-colors hover:text-primary " +
        (openMenu === item.menuKey ? "text-primary" : "text-ink");
    const common = {
      className,
      onMouseEnter: () => {
        if (mobile) return;
        if (item.menuKey && hoverIsSuppressed(item.menuKey, mountedAtRef.current)) return;
        setOpenMenu(item.menuKey ?? null);
      },
      onMouseLeave: () => {
        if (
          item.menuKey &&
          suppressHover?.id === item.menuKey &&
          Date.now() - suppressHover.at >= CLICK_HOVER_COOLDOWN_MS
        ) {
          suppressHover = null;
        }
      },
      onFocus: () => {
        if (mobile) return;
        if (item.menuKey && hoverIsSuppressed(item.menuKey, mountedAtRef.current)) return;
        setOpenMenu(item.menuKey ?? null);
      },
      onClick: () => {
        if (mobile) {
          setMobileOpen(false);
          return;
        }
        if (item.menuKey) suppressHover = { id: item.menuKey, at: Date.now() };
        setOpenMenu(null);
      },
      "aria-expanded": item.menuKey ? openMenu === item.menuKey : undefined,
    };
    const arrow = item.menuKey ? <ChevronDown className="size-3" /> : null;

    if (item.kind === "category") {
      return (
        <Link key={item.key} {...common} to="/shop" search={{ category: item.slug }}>
          {item.label}
          {arrow}
        </Link>
      );
    }
    if (item.kind === "home")
      return (
        <Link key={item.key} {...common} to="/">
          {item.label}
          {arrow}
        </Link>
      );
    return (
      <a key={item.key} {...common} href="/#workshop">
        {item.label}
        {arrow}
      </a>
    );
  };

  return (
    <header
      ref={headerRef}
      className={
        "site-header-shadow relative z-30 w-full " + (appearance.sticky ? "sticky top-0" : "")
      }
      style={headerStyle}
    >
      <div className="pathway-announcement">
        <div className="site-container flex min-h-9 items-center justify-between gap-3 text-[10px] font-semibold uppercase tracking-[.12em] sm:text-[11px]">
          <span>Free delivery on orders over $300</span>
          <span className="hidden items-center gap-2 text-secondary-foreground/80 sm:flex">
            <MapPin className="size-3.5 text-accent" /> 507 Union Trade Center
          </span>
          {categories[0] ? (
            <Link
              to="/shop"
              search={{ category: categories[0].slug }}
              className="hidden text-accent transition-colors hover:text-white sm:block"
            >
              Built to ride. Ready to roll.
            </Link>
          ) : (
            <span className="hidden text-accent sm:block">Built to ride. Ready to roll.</span>
          )}
        </div>
      </div>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <div
          className="pathway-header-bar relative border-b border-border bg-background/95 backdrop-blur"
          onMouseLeave={() => setOpenMenu(null)}
        >
          <div className="site-container grid min-h-[76px] grid-cols-[44px_minmax(0,1fr)_44px] items-center gap-2 xl:flex xl:justify-between xl:gap-5">
            <SheetTrigger asChild>
              <button
                type="button"
                className="flex size-11 items-center justify-center border border-border xl:hidden"
                aria-label="Open navigation"
                aria-expanded={mobileOpen}
              >
                <Menu className="size-5" />
              </button>
            </SheetTrigger>

            <Link
              to="/"
              className="mx-auto flex shrink-0 items-center gap-2.5 xl:mx-0"
              aria-label="Pathway home"
            >
              <span className="pathway-brand-mark flex size-10 items-center justify-center bg-primary text-primary-foreground">
                <Bike className="size-6" strokeWidth={2.1} />
              </span>
              <span className="pathway-brand-wordmark whitespace-nowrap font-display text-[21px] font-bold leading-none tracking-[-.075em] text-ink">
                PATHWAY<span className="text-primary">.</span>
              </span>
            </Link>

            <nav
              aria-label="Main navigation"
              className="hidden items-center gap-6 xl:flex 2xl:gap-8"
            >
              {items.map((item) => renderItem(item))}
            </nav>

            <div className="pathway-header-icons flex items-center justify-end gap-2 text-ink">
              <div className="relative hidden xl:block">
                <button
                  type="button"
                  onClick={() => setAccountOpen((open) => !open)}
                  aria-label={user ? "My account" : "Sign in"}
                  aria-expanded={accountOpen}
                  className="flex size-10 items-center justify-center transition-colors hover:bg-surface hover:text-primary"
                >
                  <UserRound className="size-[18px]" />
                  {favoriteCount > 0 ? (
                    <span className="absolute right-1 top-1 size-1.5 rounded-full bg-primary" />
                  ) : null}
                </button>
                {accountOpen ? (
                  <>
                    <button
                      type="button"
                      aria-hidden="true"
                      tabIndex={-1}
                      onClick={() => setAccountOpen(false)}
                      className="fixed inset-0 z-40 cursor-default"
                    />
                    <div className="absolute right-0 top-12 z-50 w-60 border border-border bg-background p-4 text-xs shadow-xl">
                      {user ? (
                        <>
                          <p className="font-display text-sm font-semibold text-ink">
                            {user.name || "Guest"}
                          </p>
                          <p className="mt-0.5 truncate text-muted-foreground">{user.email}</p>
                          <div className="mt-3 space-y-2">
                            <Link
                              to="/account"
                              onClick={() => setAccountOpen(false)}
                              className="block text-muted-foreground hover:text-primary"
                            >
                              Account
                            </Link>
                            <Link
                              to="/account/orders"
                              onClick={() => setAccountOpen(false)}
                              className="block text-muted-foreground hover:text-primary"
                            >
                              My orders
                            </Link>
                            <Link
                              to="/favorites"
                              onClick={() => setAccountOpen(false)}
                              className="block text-muted-foreground hover:text-primary"
                            >
                              Favourites ({favoriteCount})
                            </Link>
                            {user.isAdmin ? (
                              <Link
                                to="/admin"
                                onClick={() => setAccountOpen(false)}
                                className="block text-muted-foreground hover:text-primary"
                              >
                                Admin dashboard
                              </Link>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => void signOut()}
                              className="block text-left text-muted-foreground hover:text-primary"
                            >
                              Sign out
                            </button>
                          </div>
                        </>
                      ) : (
                        <>
                          <p className="text-muted-foreground">
                            Sign in to track orders and save favourites.
                          </p>
                          <Link
                            to="/auth"
                            onClick={() => setAccountOpen(false)}
                            className="btn-brand mt-3 block text-center"
                          >
                            Sign in
                          </Link>
                        </>
                      )}
                    </div>
                  </>
                ) : null}
              </div>
              <Link
                to="/cart"
                className="relative flex size-11 items-center justify-center bg-secondary text-secondary-foreground transition-colors hover:bg-primary"
                aria-label={"View cart, " + count + " items"}
              >
                <ShoppingBag className="size-[18px]" />
                <span className="absolute -right-1 -top-1 flex size-[18px] items-center justify-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground">
                  {count}
                </span>
              </Link>
            </div>
          </div>

          {openMenu ? (
            <div className="absolute inset-x-0 top-full z-50 hidden xl:block">
              <div className="mx-auto max-w-[1400px] px-4">
                <MegaMenu
                  menuKey={openMenu}
                  categories={categories}
                  panelWidth={megaMenuSettings.panelWidth}
                />
              </div>
            </div>
          ) : null}
        </div>

        <SheetContent
          side="left"
          className="w-full max-w-[360px] overflow-y-auto p-0 sm:max-w-[360px] xl:hidden"
        >
          <SheetHeader className="border-b border-border p-6 pr-14 text-left">
            <SheetTitle className="font-display text-lg font-bold text-ink">Pathway</SheetTitle>
          </SheetHeader>
          <nav aria-label="Mobile navigation" className="flex flex-col px-5">
            {items.map((item) => renderItem(item, true))}
          </nav>
          <div className="mt-5 border-t border-border px-5 py-4">
            <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Your account
            </p>
            {user ? (
              <>
                <p className="mt-2 truncate text-sm font-semibold text-ink">
                  {user.name || user.email}
                </p>
                <Link
                  to="/account"
                  onClick={() => setMobileOpen(false)}
                  className="mt-3 block py-2 text-sm text-ink"
                >
                  Account
                </Link>
                <Link
                  to="/account/orders"
                  onClick={() => setMobileOpen(false)}
                  className="block py-2 text-sm text-ink"
                >
                  My orders
                </Link>
                {user.isAdmin ? (
                  <Link
                    to="/admin"
                    onClick={() => setMobileOpen(false)}
                    className="block py-2 text-sm text-ink"
                  >
                    Admin dashboard
                  </Link>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    void signOut();
                  }}
                  className="block py-2 text-sm text-ink"
                >
                  Sign out
                </button>
              </>
            ) : (
              <Link
                to="/auth"
                onClick={() => setMobileOpen(false)}
                className="mt-3 block py-2 text-sm text-ink"
              >
                Sign in
              </Link>
            )}
            <Link
              to="/favorites"
              onClick={() => setMobileOpen(false)}
              className="mt-2 block py-2 text-sm text-ink"
            >
              Saved items ({favoriteCount})
            </Link>
          </div>
        </SheetContent>
      </Sheet>
    </header>
  );
}
