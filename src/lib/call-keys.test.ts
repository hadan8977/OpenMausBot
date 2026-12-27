// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";

import { callKey, newSince } from "./call";

const press = (key: string, target: Element, init: KeyboardEventInit = {}) => {
  let seen: ReturnType<typeof callKey> = null;
  const listen = (event: KeyboardEvent) => { seen = callKey(event); };
  window.addEventListener("keydown", listen);
  target.dispatchEvent(new KeyboardEvent("keydown", { key, code: key === " " ? "Space" : key, bubbles: true, cancelable: true, ...init }));
  window.removeEventListener("keydown", listen);
  return seen;
};
const add = (html: string) => {
  const holder = document.createElement("div");
  holder.innerHTML = html;
  document.body.append(holder);
  return holder.firstElementChild as HTMLElement;
};

afterEach(() => { document.body.innerHTML = ""; });

describe("a call's keys beside the chat", () => {
  it("hang up on Escape and stop the reading on Space from the page or an empty message field", () => {
    expect(press("Escape", document.body)).toBe("hang-up");
    expect(press(" ", document.body)).toBe("stop-reading");
    expect(press(" ", add("<textarea></textarea>"))).toBe("stop-reading");
    expect(press("Escape", add("<textarea>half a thought</textarea>"))).toBe("hang-up");
  });

  it("leave Escape to an open menu or dialog, and Space to a button or a message being typed", () => {
    expect(press("Escape", add('<div role="menu"><button>Rename</button></div>').querySelector("button")!)).toBeNull();
    expect(press("Escape", add('<div role="dialog"><input></div>').querySelector("input")!)).toBeNull();
    expect(press(" ", add("<button>Send</button>"))).toBeNull();
    expect(press(" ", add("<textarea>so far</textarea>"))).toBeNull();
    expect(press(" ", add('<div contenteditable="true">words</div>'))).toBeNull();
    expect(press("Escape", document.body, { ctrlKey: true })).toBeNull();
  });

  it("never takes a key another handler already used", () => {
    const used = (event: KeyboardEvent) => event.preventDefault();
    document.body.addEventListener("keydown", used);
    expect(press("Escape", add("<span></span>"))).toBeNull();
    document.body.removeEventListener("keydown", used);
  });

  it("stays out of the way when another modal dialog is open, even with focus on the page", () => {
    add('<div role="dialog" aria-modal="true"><p>Settings</p></div>');
    expect(press("Escape", document.body)).toBeNull();
    expect(press(" ", document.body)).toBeNull();

    document.body.innerHTML = "";
    add("<dialog open><p>Confirm</p></dialog>");
    expect(press("Escape", document.body)).toBeNull();
    expect(press(" ", document.body)).toBeNull();

    document.body.innerHTML = "";
    const alert = add('<div role="alertdialog"><p>Are you sure?</p></div>');
    expect(press("Escape", alert.querySelector("p")!)).toBeNull();
    expect(press(" ", alert.querySelector("p")!)).toBeNull();
  });

  it("still stops reading on Space inside the meeting stage, unless another modal opens on top", () => {
    const stage = add('<div role="dialog" aria-modal="true" data-meeting-stage="speaking" tabindex="-1"></div>');
    expect(press(" ", stage)).toBe("stop-reading");
    expect(press("Escape", stage)).toBeNull();

    add('<div role="alertdialog" aria-modal="true"><p>Confirm</p></div>');
    expect(press(" ", stage)).toBeNull();
    expect(press("Escape", document.body)).toBeNull();
  });
});

describe("the messages a call reads aloud", () => {
  const ids = (list: Array<{ id: string }>) => list.map((message) => message.id);
  it("are the new ones after what it saw, never older history loaded above", () => {
    const seen = new Set(["m3", "m4"]);
    expect(ids(newSince([{ id: "m1" }, { id: "m2" }, { id: "m3" }, { id: "m4" }], seen))).toEqual([]);
    expect(ids(newSince([{ id: "m3" }, { id: "r5" }, { id: "m4" }, { id: "r6" }], seen))).toEqual(["r5", "r6"]);
    expect(ids(newSince([{ id: "r1" }, { id: "r2" }], new Set()))).toEqual(["r1", "r2"]);
  });
});
