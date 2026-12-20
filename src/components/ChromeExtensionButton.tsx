import { Puzzle } from "lucide-react";

const CHROME_WEB_STORE_URL =
  "https://chromewebstore.google.com/detail/describe-this-image/kcgocmpfphfmpagfdndaejmppalmhhig?utm_source=describethisimage.com&utm_medium=referral&utm_campaign=chrome_launch";

export function AddToChromeButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <a
      className="nav-chrome"
      aria-label={label}
      title={label}
      onClick={onClick}
      href={CHROME_WEB_STORE_URL}
      target="_blank"
      rel="noopener noreferrer"
    >
      <Puzzle size={18} aria-hidden="true" />
      <span>{label}</span>
    </a>
  );
}
