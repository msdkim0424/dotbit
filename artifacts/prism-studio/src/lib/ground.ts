import { useLayoutEffect } from "react";

/** The flat colours a screen can stand on. The same ones as in index.css, for the places CSS can't reach. */
export const GROUND = {
  sun: "#ffc233",
  pink: "#f9a8b4",
  sky: "#bfe1fb",
  green: "#0a6b4c",
  night: "#1b1c21",
  white: "#ffffff",
};

/**
 * Colours everything behind the page, and the browser's own bar, so nothing else shows through at the edges.
 * On green and at night, text turns white and the things to press turn yellow.
 */
export function setGround(color: string) {
  const root = document.documentElement;
  root.style.setProperty("--ground", color);
  root.toggleAttribute("data-dark", color === GROUND.green || color === GROUND.night);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", color);
}

/** The colour behind a screen, for as long as it is up. */
export function useGround(color: string) {
  useLayoutEffect(() => setGround(color), [color]);
}
