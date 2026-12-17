import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { SiteApi } from "../api";
import type { BlogPost, CmsPage, SiteFooterWidget, SiteMenuItem, SiteSettings } from "../api";
import { useI18n } from "../i18n/I18nContext";
import { CultureCode } from "../i18n/types";
import { toAppRoute } from "../utils/routes";

type Text4 = { Fa?: string; En?: string; Ar?: string; Es?: string };

export interface MenuLink {
  /** App route (starts with "/") or an absolute external URL. */
  href: string;
  title: string;
  cta: boolean;
}

export interface FooterWidget {
  column: number;
  /** image | text | html | page | menu (CMS widget types) */
  type: string;
  title: string;
  /** Localized text of a text widget */
  text: string;
  html: string;
  imageUrl: string;
  /** App route or absolute URL; empty when the widget is not a link */
  href: string;
}

interface SiteContextValue {
  settings: SiteSettings | null;
  menu: SiteMenuItem[];
  /** Raw CMS footer, as returned by Core */
  footer: SiteFooterWidget[];
  /** CMS footer resolved for the current culture, like B2C `SiteContext.Footer` */
  footerWidgets: FooterWidget[];
  /** CMS menu resolved like B2C SiteContext: blog type → /blog, else url, else /page/{slug}. */
  menuLinks: MenuLink[];
  /** CMS strings exist for fa/en/ar/es only; the five newer languages fall back to fa like B2C. */
  pick: (text: Text4) => string;
  /** Site name from the CMS settings, else the brand name of the current culture. */
  brandName: string;
  /** Phone number of the store, when a real one is configured (the CMS placeholder is not shown) */
  contactPhone: string | null;
  page: (slug: string) => Promise<CmsPage | null>;
  blogList: (page: number, pageSize: number) => Promise<{ totalCount: number; items: BlogPost[] } | null>;
  blogPost: (slug: string) => Promise<BlogPost | null>;
}

const SiteContext = createContext<SiteContextValue | null>(null);
const CMS_LANGS: CultureCode[] = ["fa", "en", "ar", "es"];
const BRAND_FALLBACK: Record<CultureCode, string> = {
  fa: "پی‌رنگ",
  en: "Peyrang",
  ar: "بي‌رنگ",
  es: "Peyrang",
  de: "Peyrang",
  nl: "Peyrang",
  it: "Peyrang",
  fr: "Peyrang",
  pt: "Peyrang",
};

/** Bundles the four CMS text columns of a record for `pick`. */
export function four(Fa?: string | null, En?: string | null, Ar?: string | null, Es?: string | null): Text4 {
  return { Fa: Fa ?? undefined, En: En ?? undefined, Ar: Ar ?? undefined, Es: Es ?? undefined };
}

const trimmed = (value: string | null | undefined): string => (value ?? "").trim();

export function SiteProvider({ children }: { children: React.ReactNode }) {
  const { culture } = useI18n();
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [menu, setMenu] = useState<SiteMenuItem[]>([]);
  const [footer, setFooter] = useState<SiteFooterWidget[]>([]);

  useEffect(() => {
    let cancelled = false;
    SiteApi.settings().then((s) => !cancelled && setSettings(s ?? null)).catch(() => undefined);
    Promise.all([SiteApi.menu(culture), SiteApi.footer(culture)])
      .then(([m, f]) => {
        if (cancelled) return;
        setMenu(Array.isArray(m) ? m : []);
        setFooter(Array.isArray(f) ? f : []);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [culture]);

  const value = useMemo<SiteContextValue>(() => {
    // B2C SiteContext.Pick: the culture's text, then fa; Spanish falls back to English before fa
    const pick = (text: Text4) => {
      const fallbacks: Record<CultureCode, (keyof Text4)[]> = {
        en: ["En", "Fa"],
        ar: ["Ar", "Fa"],
        es: ["Es", "En", "Fa"],
        fa: ["Fa", "En"],
        de: ["Fa", "En"],
        nl: ["Fa", "En"],
        it: ["Fa", "En"],
        fr: ["Fa", "En"],
        pt: ["Fa", "En"],
      };
      for (const key of fallbacks[culture] ?? ["Fa", "En"]) {
        const found = text?.[key];
        if (trimmed(found)) return found as string;
      }
      return "";
    };
    const menuLinks: MenuLink[] = menu.map((item) => {
      const url = trimmed(item.url);
      const slug = trimmed(item.pageSlug);
      const raw = item.itemType === "blog" ? "/blog" : url || (slug ? `/page/${slug}` : "/");
      const title =
        pick(four(item.titleFa, item.titleEn, item.titleAr, item.titleEs)) ||
        pick(four(item.pageTitleFa, item.pageTitleEn, item.pageTitleAr, item.pageTitleEs)) ||
        slug;
      return { href: /^https?:\/\//i.test(raw) ? raw : toAppRoute(raw), title, cta: raw === "/order/wizard" };
    });
    // B2C SiteContext: "page" widgets link to their page, "menu" widgets to their url; page widgets have no separate title
    const footerWidgets: FooterWidget[] = footer.map((widget) => {
      const slug = trimmed(widget.pageSlug);
      const href = widget.widgetType === "page" ? (slug ? `/page/${slug}` : "") : widget.widgetType === "menu" ? trimmed(widget.url) : "";
      const textLegacy = trimmed(widget.text);
      // culture columns first, then the single legacy "text" column (B2C PickTextOrNull)
      const text = pick(four(widget.textFa, widget.textEn, widget.textAr, widget.textEs)) || textLegacy;
      return {
        column: Number(widget.columnIndex) || 1,
        type: widget.widgetType,
        title: widget.widgetType === "page" && slug ? "" : pick(four(widget.titleFa, widget.titleEn, widget.titleAr, widget.titleEs)),
        text,
        html: trimmed(widget.html),
        imageUrl: trimmed(widget.imageUrl),
        href: /^https?:\/\//i.test(href) ? href : href ? toAppRoute(href) : "",
      };
    });
    const phone = trimmed(settings?.contactPhone).replace(/ /g, "");
    const phoneIsPlaceholder = !phone || phone.startsWith("02100000000");
    return {
      settings,
      menu,
      footer,
      footerWidgets,
      menuLinks,
      pick,
      brandName: pick(four(settings?.siteNameFa, settings?.siteNameEn, settings?.siteNameAr, settings?.siteNameEs)) || BRAND_FALLBACK[culture],
      contactPhone: phoneIsPlaceholder ? null : trimmed(settings?.contactPhone),
      page: async (slug: string) => {
        try {
          return await SiteApi.page(slug, culture);
        } catch {
          return null;
        }
      },
      blogList: async (page: number, pageSize: number) => {
        try {
          return await SiteApi.blog(page, pageSize, culture);
        } catch {
          return null;
        }
      },
      blogPost: async (slug: string) => {
        try {
          return await SiteApi.blogPost(slug, culture);
        } catch {
          return null;
        }
      },
    };
  }, [settings, menu, footer, culture]);

  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

export function useSite(): SiteContextValue {
  const ctx = useContext(SiteContext);
  if (!ctx) throw new Error("useSite must be inside SiteProvider");
  return ctx;
}
