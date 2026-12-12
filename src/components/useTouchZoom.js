import { useEffect, useRef } from 'react';

export function useTouchZoom(areaRef, zoom, setZoom) {
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;

  useEffect(() => {
    const area = areaRef.current;
    if (!area) return;

    let previous = null;
    let moved = false;
    let frame = 0;

    function measure(touches) {
      const a = touches[0];
      const b = touches[1];

      return {
        x: b ? (a.clientX + b.clientX) / 2 : a.clientX,
        y: b ? (a.clientY + b.clientY) / 2 : a.clientY,
        distance: b ? Math.hypot(
          a.clientX - b.clientX,
          a.clientY - b.clientY
        ) : 0,
        count: b ? 2 : 1
      };
    }

    function start(e) {
      if (!previous) moved = false;
      previous = measure(e.touches);

      if (e.touches.length >= 2) {
        moved = true;
        e.preventDefault();
      }
    }

    function move(e) {
      if (!previous || !e.touches.length) return;

      const current = measure(e.touches);

      if (current.count !== previous.count) {
        previous = current;
        return;
      }

      e.preventDefault();
      moved = true;

      const dx = current.x - previous.x;
      const dy = current.y - previous.y;

      if (current.count === 2 && previous.distance > 0) {
        const oldZoom = zoomRef.current;

        const nextZoom = Math.max(
          0.02,
          Math.min(
            4,
            oldZoom * current.distance / previous.distance
          )
        );

        const rect = area.getBoundingClientRect();
        const x = previous.x - rect.left;
        const y = previous.y - rect.top;

        const left = (area.scrollLeft + x)
          * nextZoom / oldZoom - x - dx;

        const top = (area.scrollTop + y)
          * nextZoom / oldZoom - y - dy;

        zoomRef.current = nextZoom;
        setZoom(nextZoom);

        cancelAnimationFrame(frame);

        frame = requestAnimationFrame(() => {
          area.scrollLeft = left;
          area.scrollTop = top;
        });

      } else {
        area.scrollLeft -= dx;
        area.scrollTop -= dy;
      }

      previous = current;
    }

    function end(e) {
      if (moved && e.cancelable) e.preventDefault();

      previous = e.touches.length
        ? measure(e.touches)
        : null;
    }

    function cancel() {
      previous = null;
      moved = false;
    }

    area.addEventListener('touchstart', start, {passive:false});
    area.addEventListener('touchmove', move, {passive:false});
    area.addEventListener('touchend', end, {passive:false});
    area.addEventListener('touchcancel', cancel);

    return () => {
      cancelAnimationFrame(frame);
      area.removeEventListener('touchstart', start);
      area.removeEventListener('touchmove', move);
      area.removeEventListener('touchend', end);
      area.removeEventListener('touchcancel', cancel);
    };
  }, [areaRef, setZoom]);
}
