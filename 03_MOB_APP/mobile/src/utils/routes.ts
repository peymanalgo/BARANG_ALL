/** Maps a B2C web path to the app route that implements the same page. Query strings are kept. */
function mapPath(pathname: string): string {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (clean === "/order/wizard") return "/studio";
  const shirt = /^\/order\/shirt\/([0-9a-f-]{36})$/i.exec(clean);
  if (shirt) return `/studio?design=${shirt[1]}`;
  // B2C keeps these as redirects to the order page for old links
  const legacyOrder = /^\/order\/(?:package|print|review)\/([0-9a-f-]{36})$/i.exec(clean);
  if (legacyOrder) return `/account/orders/${legacyOrder[1]}`;
  // Linked by the dashboard; B2C has no page behind it, the wizard with the design is the intended target
  if (clean === "/order/select") return "/studio";
  const order = /^\/account\/order\/([0-9a-f-]{36})$/i.exec(clean);
  if (order) return `/account/orders/${order[1]}`;
  if (clean === "/about") return "/page/about";
  if (clean === "/contact") return "/page/contact";
  // "Printing" entry of the static menu: the home page scrolled to its feature cards
  const homeSection = /^\/#([\w-]+)$/.exec(clean);
  if (homeSection) return `/?section=${homeSection[1]}`;
  return clean;
}

export function toAppRoute(href: string): string {
  if (/^https?:\/\//i.test(href)) return href;
  const queryAt = href.indexOf("?");
  return queryAt === -1 ? mapPath(href) : `${mapPath(href.slice(0, queryAt))}${href.slice(queryAt)}`;
}

/** Only same-app paths may be used as a post-login destination. */
export function safeReturnUrl(value?: string | null): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("://")) return null;
  return toAppRoute(value);
}

export function routeTarget(href: string): { pathname: string; params?: Record<string, string> } {
  const queryAt = href.indexOf("?");
  const pathname = queryAt === -1 ? href : href.slice(0, queryAt);
  if (queryAt === -1) return { pathname };
  const params: Record<string, string> = {};
  for (const pair of href.slice(queryAt + 1).split("&")) {
    if (!pair) continue;
    const [rawKey, rawValue = ""] = pair.split("=");
    params[decodeURIComponent(rawKey)] = decodeURIComponent(rawValue.replace(/\+/g, " "));
  }
  return { pathname, params };
}

/** Where B2C sends the user after a successful sign-in or registration. */
export function afterSignIn(customerReady: boolean, returnUrl?: string | null): { pathname: string; params?: Record<string, string> } {
  const back = safeReturnUrl(returnUrl);
  if (!customerReady) {
    return back ? routeTarget(`/auth/complete-profile?returnUrl=${encodeURIComponent(back)}`) : { pathname: "/auth/complete-profile" };
  }
  return routeTarget(back ?? "/account");
}
