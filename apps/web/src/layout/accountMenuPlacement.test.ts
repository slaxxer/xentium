import { describe, expect, it } from "vitest";
import { defaultLayoutFor } from "@xentium/contracts";
import { findNode } from "./blockTree";
import { accountMenuPlace, placeAccountMenu } from "./accountMenuPlacement";

const header = () => structuredClone(defaultLayoutFor("chrome.header").regions);

describe("account menu placement", () => {
  it("reads the core look as the navbar (masthead buttons off)", () => {
    expect(accountMenuPlace(header())).toBe("navbar");
  });

  it("moving it to the masthead turns the masthead's buttons on", () => {
    const next = placeAccountMenu(header(), "masthead");
    expect(accountMenuPlace(next)).toBe("masthead");
    const band = findNode(next, "h-band")!.node;
    expect(band.props.showButtons).toBeUndefined();
    expect(findNode(next, "h-user")!.parentId).toBe("h-band");
  });

  it("moving it to the navbar puts it there, at the right end", () => {
    const next = placeAccountMenu(placeAccountMenu(header(), "masthead"), "navbar");
    const at = findNode(next, "h-user")!;
    expect(at.parentId).toBe("h-navbar");
    expect(at.node.align).toBe("right");
    expect(accountMenuPlace(next)).toBe("navbar");
    // And back: the masthead drops the alignment again.
    const back = placeAccountMenu(next, "masthead");
    expect(findNode(back, "h-user")!.node.align).toBeUndefined();
  });
});
