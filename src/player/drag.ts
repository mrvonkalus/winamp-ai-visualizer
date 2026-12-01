/**
 * Clamp window position to stay fully inside viewport.
 * @param x Window left position
 * @param y Window top position
 * @param w Window width
 * @param h Window height
 * @param vw Viewport width
 * @param vh Viewport height
 * @returns Clamped [x, y]
 */
export function clampPosition(
  x: number,
  y: number,
  w: number,
  h: number,
  vw: number,
  vh: number
): [number, number] {
  // If window doesn't fit, pin to top-left
  if (w > vw || h > vh) {
    return [0, 0];
  }
  
  const clampedX = Math.max(0, Math.min(vw - w, x));
  const clampedY = Math.max(0, Math.min(vh - h, y));
  
  return [clampedX, clampedY];
}

/**
 * Make an element draggable by its title bar.
 * @param element The window element
 * @param handle The drag handle (title bar)
 */
export function makeDraggable(element: HTMLElement, handle: HTMLElement): () => void {
  let isDragging = false;
  let startX = 0;
  let startY = 0;
  let offsetX = 0;
  let offsetY = 0;

  const onPointerDown = (e: PointerEvent) => {
    // Ignore if clicking a button or input
    const target = e.target as HTMLElement;
    if (target.tagName === 'BUTTON' || target.tagName === 'INPUT') {
      return;
    }

    isDragging = true;
    startX = e.clientX;
    startY = e.clientY;

    const rect = element.getBoundingClientRect();
    offsetX = startX - rect.left;
    offsetY = startY - rect.top;

    handle.setPointerCapture(e.pointerId);
    e.preventDefault();
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!isDragging) return;

    const newX = e.clientX - offsetX;
    const newY = e.clientY - offsetY;

    const rect = element.getBoundingClientRect();
    const [clampedX, clampedY] = clampPosition(
      newX,
      newY,
      rect.width,
      rect.height,
      window.innerWidth,
      window.innerHeight
    );

    element.style.left = `${clampedX}px`;
    element.style.top = `${clampedY}px`;
  };

  const onPointerUp = (e: PointerEvent) => {
    if (!isDragging) return;
    isDragging = false;
    handle.releasePointerCapture(e.pointerId);
  };

  const onResize = () => {
    // Re-clamp on resize
    const rect = element.getBoundingClientRect();
    const [clampedX, clampedY] = clampPosition(
      rect.left,
      rect.top,
      rect.width,
      rect.height,
      window.innerWidth,
      window.innerHeight
    );
    element.style.left = `${clampedX}px`;
    element.style.top = `${clampedY}px`;
  };

  handle.addEventListener('pointerdown', onPointerDown);
  handle.addEventListener('pointermove', onPointerMove);
  handle.addEventListener('pointerup', onPointerUp);
  window.addEventListener('resize', onResize);

  // Return cleanup function
  return () => {
    handle.removeEventListener('pointerdown', onPointerDown);
    handle.removeEventListener('pointermove', onPointerMove);
    handle.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('resize', onResize);
  };
}
