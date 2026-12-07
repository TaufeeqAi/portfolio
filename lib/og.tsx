import { ImageResponse } from "next/og";
import { site } from "@/lib/site";

/** Shared layout for generated social cards (1200 × 630, spec colours). */
export const OG_SIZE = { width: 1200, height: 630 };

export function ogCard({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
}) {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "72px 80px",
        background: "radial-gradient(circle at 82% 30%, rgba(98,214,197,0.18), #080c12 55%)",
        color: "#f2f6f8",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div
          style={{
            display: "flex",
            fontSize: 26,
            letterSpacing: 4,
            textTransform: "uppercase",
            color: "#62d6c5",
          }}
        >
          {eyebrow}
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 28,
            fontSize: title.length > 28 ? 72 : 88,
            fontWeight: 700,
            lineHeight: 1.05,
            letterSpacing: -2,
            maxWidth: 980,
          }}
        >
          {title}
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 28,
            fontSize: 32,
            lineHeight: 1.4,
            color: "#a2b0bd",
            maxWidth: 960,
          }}
        >
          {subtitle.length > 150 ? `${subtitle.slice(0, 147)}…` : subtitle}
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", fontSize: 26, color: "#a2b0bd" }}>
        <div
          style={{
            display: "flex",
            width: 18,
            height: 18,
            borderRadius: 999,
            background: "#62d6c5",
            marginRight: 16,
          }}
        />
        {site.name} · AI Engineer
      </div>
    </div>,
    OG_SIZE,
  );
}
