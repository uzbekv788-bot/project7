/** Single-file replacement for next/link: a plain anchor with a "#/route" href; the router intercepts the click. */
import type { AnchorHTMLAttributes, Ref } from "react";

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  href: string | { pathname?: string; hash?: string };
  prefetch?: boolean | null;
  replace?: boolean;
  scroll?: boolean;
  ref?: Ref<HTMLAnchorElement>;
};

export default function Link({ href, prefetch, replace, scroll, ...rest }: Props) {
  void prefetch; // everything is already in the page
  const url = typeof href === "string" ? href : `${href.pathname ?? ""}${href.hash ? `#${href.hash}` : ""}`;
  return (
    <a
      {...rest}
      href={url.startsWith("/") ? `#${url}` : url}
      data-replace={replace ? "" : undefined}
      data-noscroll={scroll === false ? "" : undefined}
    />
  );
}
