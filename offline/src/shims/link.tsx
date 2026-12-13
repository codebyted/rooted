// Stand-in for next/link: a plain anchor that navigates without reloading the page.
import type { AnchorHTMLAttributes, MouseEvent, Ref } from "react";
import { navigate } from "./navigation";

type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  href: string | { pathname?: string; query?: Record<string, string> };
  replace?: boolean;
  scroll?: boolean;
  prefetch?: boolean | null;
  ref?: Ref<HTMLAnchorElement>;
};

function toHref(href: LinkProps["href"]): string {
  if (typeof href === "string") return href;
  const query = href.query ? `?${new URLSearchParams(href.query).toString()}` : "";
  return `${href.pathname ?? ""}${query}`;
}

export default function Link({ href, replace, scroll, prefetch: _prefetch, onClick, ref, ...rest }: LinkProps) {
  const target = toHref(href);
  return (
    <a
      ref={ref}
      href={target}
      {...rest}
      onClick={(event: MouseEvent<HTMLAnchorElement>) => {
        onClick?.(event);
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        if (rest.target && rest.target !== "_self") return;
        const url = new URL(target, window.location.href);
        if (url.origin !== window.location.origin) return;
        event.preventDefault();
        navigate(target, { replace, scroll });
      }}
    />
  );
}
