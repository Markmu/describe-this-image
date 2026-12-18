import { TriangleAlert } from "lucide-react";

export function ImageSizeAlert({ message, details }: { message?: string; details?: string }) {
  return (
    <div className="image-size-alert" role="alert">
      <TriangleAlert size={22} aria-hidden="true" />
      <div>
        <strong>{message ?? "Image too large · 10 MB limit"}</strong>
        {details && <p>{details}</p>}
        {!message && <p>Compress the image or choose a file of 10 MB or less.</p>}
      </div>
    </div>
  );
}
