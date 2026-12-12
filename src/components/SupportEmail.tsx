const address = "support@describethisimage.com";

export function SupportEmail() {
  return (
    <a href={`mailto:${address}`} className="underline underline-offset-4 [overflow-wrap:anywhere]">
      {address}
    </a>
  );
}
