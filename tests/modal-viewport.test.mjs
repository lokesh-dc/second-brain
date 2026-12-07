import assert from "node:assert/strict";
import test from "node:test";
import { registerHooks } from "node:module";
registerHooks({ resolve(specifier, context, next) {
  if (specifier === "react") return { url: "data:text/javascript,export function useEffect(fn){globalThis.modalTestCleanup=fn();}", shortCircuit: true };
  return next(specifier, context);
}});
const { useModalViewport } = await import("../hooks/use-modal-viewport.ts");

test("keyboard resize keeps focus in the modal scroll area and removes viewport handlers on close", () => {
  const names = ["window", "document", "HTMLElement", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame", "modalTestCleanup"];
  const saved = names.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
  try {
    class Element extends EventTarget {
      parentElement = null; scrollTop = 0; scrollHeight = 1200; clientHeight = 800;
      styleValues = new Map();
      style = { setProperty: (key, value) => this.styleValues.set(key, value), removeProperty: (key) => this.styleValues.delete(key) };
      contains(node) { for (let el = node; el; el = el.parentElement) if (el === this) return true; return false; }
      matches() { return true; }
      getBoundingClientRect() { return this.bounds || { top: 0, bottom: 800, height: 800 }; }
    }
    const viewport = Object.assign(new EventTarget(), { height: 800, offsetTop: 0 });
    globalThis.window = Object.assign(new EventTarget(), { innerHeight: 800, visualViewport: viewport });
    globalThis.HTMLElement = Element;
    const root = new Element();
    const field = new Element(); field.parentElement = root;
    field.bounds = { top: 600, bottom: 640, height: 40 };
    globalThis.document = { activeElement: field };
    globalThis.getComputedStyle = () => ({ overflowY: "auto" });
    let frameId = 0;
    const frames = new Map();
    globalThis.requestAnimationFrame = (callback) => { const id = ++frameId; frames.set(id, callback); return id; };
    globalThis.cancelAnimationFrame = (id) => frames.delete(id);
    const flush = () => { const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach((callback) => callback()); };
    useModalViewport({ current: root }, true); flush();
    assert.equal(root.styleValues.get("--modal-viewport-height"), "800px");
    assert.equal(root.scrollTop, 0);
    viewport.height = 320; viewport.dispatchEvent(new Event("resize")); flush();
    assert.equal(root.styleValues.get("--modal-viewport-height"), "320px");
    assert.equal(root.styleValues.get("--modal-viewport-bottom"), "480px");
    assert.equal(root.styleValues.get("--modal-safe-bottom"), "0px");
    assert.equal(root.scrollTop, 332);
    viewport.height = 300; viewport.offsetTop = 50; viewport.dispatchEvent(new Event("scroll")); flush();
    assert.equal(root.styleValues.get("--modal-viewport-top"), "50px");
    assert.equal(root.styleValues.get("--modal-viewport-bottom"), "450px");
    viewport.height = 800; viewport.offsetTop = 0; viewport.dispatchEvent(new Event("resize")); flush();
    assert.equal(root.styleValues.get("--modal-viewport-bottom"), "0px");
    globalThis.modalTestCleanup();
    assert.equal(root.styleValues.size, 0);
    viewport.dispatchEvent(new Event("resize")); root.dispatchEvent(new Event("focusin"));
    assert.equal(frames.size, 0);
  } finally {
    for (const [name, descriptor] of saved) { if (descriptor) Object.defineProperty(globalThis, name, descriptor); else delete globalThis[name]; }
  }
});
