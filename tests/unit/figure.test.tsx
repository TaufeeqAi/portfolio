import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Figure } from "@/components/ui/figure";

const src = "https://abc.supabase.co/storage/v1/object/public/project-media/emma/diagram.webp";

describe("Figure", () => {
  it("uses the image's own size when it is known, so nothing shifts", () => {
    render(
      <Figure
        image={{ src, alt: "EMMA architecture", width: 1600, height: 900 }}
        caption="Pipeline"
      />,
    );
    const image = screen.getByRole("img", { name: "EMMA architecture" });
    expect(image).toHaveAttribute("width", "1600");
    expect(image).toHaveAttribute("height", "900");
    expect(screen.queryByTestId("figure-frame")).toBeNull();
    expect(screen.getByText("Pipeline").tagName).toBe("FIGCAPTION");
  });

  it("reserves a 16:10 frame when the size is unknown", () => {
    render(<Figure image={{ src, alt: "EMMA dashboard", width: null, height: null }} />);
    expect(screen.getByTestId("figure-frame")).toHaveClass("aspect-[16/10]");
    expect(screen.getByRole("img", { name: "EMMA dashboard" })).not.toHaveAttribute("width");
  });
});
