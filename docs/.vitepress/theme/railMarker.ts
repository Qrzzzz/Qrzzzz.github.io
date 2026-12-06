export interface RailMarkerOptions {
  containerSelector: string;
  linkSelector: string;
  activeSelector: string;
}

export function createRailMarker({
  containerSelector,
  linkSelector,
  activeSelector
}: RailMarkerOptions) {
  let container: HTMLElement | undefined;
  let marker: HTMLSpanElement | undefined;
  let resizeObserver: ResizeObserver | undefined;
  let mutationObserver: MutationObserver | undefined;
  let markerFrame = 0;

  function isVisible(element: HTMLElement) {
    return element.getClientRects().length > 0;
  }

  function activeLink() {
    const active = container?.querySelector<HTMLElement>(activeSelector);
    return active && isVisible(active) ? active : undefined;
  }

  function moveMarker(target: HTMLElement, preview = false) {
    if (!container || !marker || !isVisible(target)) return;

    const containerRect = container.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const styles = window.getComputedStyle(target);
    const padTop = Number.parseFloat(styles.paddingTop) || 0;
    const padBottom = Number.parseFloat(styles.paddingBottom) || 0;
    const inset = 3;
    const y = targetRect.top - containerRect.top + padTop + inset;
    const height = Math.max(14, targetRect.height - padTop - padBottom - inset * 2);
    const isReady = marker.classList.contains("is-ready");

    if (!isReady) marker.classList.add("is-preparing");
    marker.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
    marker.style.height = `${height.toFixed(1)}px`;
    marker.classList.toggle("is-preview", preview);
    marker.classList.add("is-visible");

    if (!isReady) {
      void marker.offsetHeight;
      marker.classList.remove("is-preparing");
      marker.classList.add("is-ready");
    }
  }

  function scheduleSync() {
    if (markerFrame) window.cancelAnimationFrame(markerFrame);
    markerFrame = window.requestAnimationFrame(() => {
      markerFrame = 0;
      const active = activeLink();
      if (active) moveMarker(active, false);
      else marker?.classList.remove("is-visible", "is-preview");
    });
  }

  function eventLink(target: EventTarget | null) {
    if (!(target instanceof HTMLElement)) return undefined;
    const link = target.closest<HTMLElement>(linkSelector);
    return link && container?.contains(link) ? link : undefined;
  }

  function handlePointerOver(event: PointerEvent) {
    const link = eventLink(event.target);
    if (!link) return;
    moveMarker(link, link !== activeLink());
  }

  function handlePointerLeave() {
    scheduleSync();
  }

  function handleFocusIn(event: FocusEvent) {
    const link = eventLink(event.target);
    if (!link) return;
    moveMarker(link, link !== activeLink());
  }

  function handleFocusOut(event: FocusEvent) {
    const nextTarget = event.relatedTarget;
    if (!(nextTarget instanceof Node) || !container?.contains(nextTarget)) {
      scheduleSync();
    }
  }

  function attach() {
    if (container?.isConnected && marker?.isConnected) return;

    const nextContainer = document.querySelector<HTMLElement>(containerSelector);
    if (!nextContainer) return;

    container = nextContainer;
    marker = document.createElement("span");
    marker.className = "rail-marker";
    marker.setAttribute("aria-hidden", "true");
    container.append(marker);

    container.addEventListener("pointerover", handlePointerOver);
    container.addEventListener("pointerleave", handlePointerLeave);
    container.addEventListener("focusin", handleFocusIn);
    container.addEventListener("focusout", handleFocusOut);

    resizeObserver = new ResizeObserver(scheduleSync);
    resizeObserver.observe(container);

    mutationObserver = new MutationObserver(() => {
      scheduleSync();
    });
    mutationObserver.observe(container, {
      attributes: true,
      attributeFilter: ["class"],
      childList: true,
      subtree: true
    });
  }

  function detach() {
    if (markerFrame) window.cancelAnimationFrame(markerFrame);
    markerFrame = 0;
    resizeObserver?.disconnect();
    mutationObserver?.disconnect();

    if (container) {
      container.removeEventListener("pointerover", handlePointerOver);
      container.removeEventListener("pointerleave", handlePointerLeave);
      container.removeEventListener("focusin", handleFocusIn);
      container.removeEventListener("focusout", handleFocusOut);
    }

    marker?.remove();
    container = undefined;
    marker = undefined;
    resizeObserver = undefined;
    mutationObserver = undefined;
  }

  return {
    mount() {
      attach();
      window.addEventListener("resize", scheduleSync, { passive: true });
      scheduleSync();
    },
    sync() {
      if (!container?.isConnected || !marker?.isConnected) {
        detach();
        attach();
      }
      scheduleSync();
    },
    destroy() {
      window.removeEventListener("resize", scheduleSync);
      detach();
    }
  };
}
