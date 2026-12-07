"use client";

import { useEffect, type RefObject } from "react";

/** Track the actually visible viewport, including iOS keyboard/pan changes. */
export function useModalViewport(ref: RefObject<HTMLElement | null>, open: boolean) {
  useEffect(() => {
    if (!open) return;
    const root = ref.current;
    if (!root) return;
    const viewport = window.visualViewport;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const height = viewport?.height ?? window.innerHeight;
        const top = viewport?.offsetTop ?? 0;
        const bottom = Math.max(0, window.innerHeight - top - height);
        root.style.setProperty("--modal-viewport-height", `${height}px`);
        root.style.setProperty("--modal-viewport-top", `${top}px`);
        root.style.setProperty("--modal-viewport-bottom", `${bottom}px`);
        root.style.setProperty("--modal-safe-bottom", window.innerHeight - height > 150 ? "0px" : "env(safe-area-inset-bottom, 0px)");

        const focused = document.activeElement;
        if (!(focused instanceof HTMLElement) || !root.contains(focused) || !focused.matches("input, textarea, select, [contenteditable=true]")) return;
        // Scroll only a modal scroll container; scrollIntoView can pan the page
        // behind an iOS modal and leave fixed-position controls off-screen.
        let scroller: HTMLElement | null = focused.parentElement;
        while (scroller && root.contains(scroller)) {
          if (/(auto|scroll)/.test(getComputedStyle(scroller).overflowY) && scroller.scrollHeight > scroller.clientHeight) break;
          scroller = scroller.parentElement;
        }
        if (!scroller || !root.contains(scroller)) return;
        const field = focused.getBoundingClientRect();
        const bounds = scroller.getBoundingClientRect();
        const visibleTop = Math.max(top, bounds.top) + 12;
        const visibleBottom = Math.min(top + height, bounds.bottom) - 12;
        if (field.top < visibleTop || field.height > visibleBottom - visibleTop) scroller.scrollTop += field.top - visibleTop;
        else if (field.bottom > visibleBottom) scroller.scrollTop += field.bottom - visibleBottom;
      });
    };
    update();
    viewport?.addEventListener("resize", update);
    viewport?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    root.addEventListener("focusin", update);
    return () => {
      cancelAnimationFrame(frame);
      viewport?.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      root.removeEventListener("focusin", update);
      for (const property of ["--modal-viewport-height", "--modal-viewport-top", "--modal-viewport-bottom", "--modal-safe-bottom"]) root.style.removeProperty(property);
    };
  }, [ref, open]);
}
