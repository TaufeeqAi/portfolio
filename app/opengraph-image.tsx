import { OG_SIZE, ogCard } from "@/lib/og";
import { site } from "@/lib/site";

export const alt = `${site.name} — ${site.role}`;
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return ogCard({
    eyebrow: "AI Engineer / Agentic AI / Full-Stack AI",
    title: site.name,
    subtitle: "Building intelligent systems, agents, and real-time AI applications.",
  });
}
