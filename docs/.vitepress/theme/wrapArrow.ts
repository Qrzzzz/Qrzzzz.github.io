const svgNamespace = "http://www.w3.org/2000/svg";

export function attachWrapArrow(button: HTMLButtonElement) {
  const svg = document.createElementNS(svgNamespace, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const lines = document.createElementNS(svgNamespace, "path");
  const head = document.createElementNS(svgNamespace, "path");
  head.setAttribute("d", "M-3 -3 L0 0 L-3 3");
  svg.append(lines, head);
  button.append(svg);

  // Grow a circular bend and keep the arrowhead tangent to its end.
  let progress = 0;
  let frame = 0;
  function draw(value: number) {
    progress = value;
    const angle = value * Math.PI;
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    const x = 14 + 4 * sin;
    const y = 15 - 4 * cos;
    const length = 7 - 3 * value;
    const tipX = x + length * cos;
    const tipY = y + length * sin;
    lines.setAttribute("d", `M3 4H21 M3 19H${14 - 8 * value} M3 11H14 A4 4 0 0 1 ${x} ${y} L${tipX} ${tipY}`);
    head.setAttribute("transform", `translate(${tipX} ${tipY}) rotate(${180 * value})`);
  }
  draw(0);
  button.addEventListener("click", () => {
    const target = button.getAttribute("aria-pressed") === "true" ? 0 : 1;
    button.setAttribute("aria-pressed", String(target === 1));
    cancelAnimationFrame(frame);
    const start = progress;
    const duration = 340 * Math.abs(target - start);
    if (!duration || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      draw(target);
      return;
    }
    const started = performance.now();
    function tick(now: number) {
      const t = Math.min(1, Math.max(0, (now - started) / duration));
      const eased = t * t * (3 - 2 * t);
      draw(start + (target - start) * eased);
      if (t < 1 && button.isConnected) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  });
}
