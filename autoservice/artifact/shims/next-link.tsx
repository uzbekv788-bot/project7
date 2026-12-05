import type { AnchorHTMLAttributes } from "react";
import { pathToHash } from "../router";

export default function Link({
  href,
  ...rest
}: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return <a {...rest} href={href.startsWith("/") ? pathToHash(href) : href} />;
}
