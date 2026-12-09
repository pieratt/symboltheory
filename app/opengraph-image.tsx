import { ImageResponse } from "next/og";
import { SITE_LINE, SITE_NAME } from "../site/meta";

export const alt = SITE_NAME;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The card a pasted link shows: the name on a white page, the practice under it. */
export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#fff",
          color: "#000",
          padding: 72,
        }}
      >
        <div style={{ fontSize: 132, fontWeight: 700, letterSpacing: -5, lineHeight: 1 }}>{SITE_NAME}</div>
        <div style={{ fontSize: 30, letterSpacing: 1, textTransform: "uppercase" }}>{SITE_LINE}</div>
      </div>
    ),
    size,
  );
}
