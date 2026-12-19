import { ArrowUpRight, Puzzle } from "lucide-react";

export const CHROME_WEB_STORE_URL =
  "https://chromewebstore.google.com/detail/describe-this-image/kcgocmpfphfmpagfdndaejmppalmhhig?utm_source=describethisimage.com&utm_medium=referral&utm_campaign=chrome_launch";

export function AddToChromeButton() {
  return (
    <a
      className="design-button add-to-chrome"
      href={CHROME_WEB_STORE_URL}
      target="_blank"
      rel="noopener noreferrer"
    >
      <Puzzle size={18} aria-hidden="true" />
      <span>Add to Chrome</span>
      <ArrowUpRight size={18} aria-hidden="true" />
    </a>
  );
}
