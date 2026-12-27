/** Colours everything behind the page, and the browser's own bar, so nothing else shows through at the edges. */
export function setGround(color: string) {
  document.documentElement.style.setProperty("--ground", color);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", color);
}
