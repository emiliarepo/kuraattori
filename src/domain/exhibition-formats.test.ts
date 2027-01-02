import { describe, expect, it } from "vitest";
import {
  keywordMatcher,
  preferredFormat,
  uniqueKeywords,
} from "./exhibition-formats";

describe("discovery settings", () => {
  it("finds a specific form in a Finnish description without assuming every video is art", () => {
    const show = {
      titleFi: "Ääni",
      descriptionFi: "Musiikkia ja videopelejä, video-opas.",
    };
    expect(preferredFormat(show, ["media"])).toBeUndefined();
    expect(
      preferredFormat(
        { ...show, descriptionFi: "Teos yhdistää äänitaidetta ja valoa." },
        ["media"],
      ),
    ).toBe("media");
    expect(
      preferredFormat({ ...show, descriptionFi: "Veistosinstallaatio" }, [
        "installation",
      ]),
    ).toBe("installation");
    expect(
      preferredFormat({ ...show, titleFi: "Suurnäyttely" }, ["major"]),
    ).toBe("major");
    expect(
      preferredFormat({ ...show, titleFi: "Retrospektiivi" }, []),
    ).toBeUndefined();
  });
  it("matches whole phrases, ignores case and punctuation and favours the title", () => {
    expect(uniqueKeywords([" Aalto ", "aalto", "AALTO", "Ääni"])).toEqual([
      "Aalto",
      "Ääni",
    ]);
    const match = keywordMatcher(["Aalto", "Hilma af Klint", "a.*"]);
    expect(
      match({ titleFi: "Aaltoliike", descriptionFi: null }),
    ).toBeUndefined();
    expect(
      match({ titleFi: "HILMA AF KLINT – väri", descriptionFi: "Aalto" }),
    ).toEqual({ keyword: "Hilma af Klint", inTitle: true });
    expect(
      match({ titleFi: "Väri", descriptionFi: "Hilma  af Klint." }),
    ).toEqual({ keyword: "Hilma af Klint", inTitle: false });
  });
});
