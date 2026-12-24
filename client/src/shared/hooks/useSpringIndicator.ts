import { useLayoutEffect, useRef } from 'react';

export interface Spring {
  position: number;
  velocity: number;
}
export function stepSpring(state: Spring, target: number, dt: number): Spring {
  // Unit mass; damped oscillator x'' = -k(x-target) - c*x'.
  // Clamp each integration step to 1/120s for stability after a slow frame.
  let remaining = Math.max(0, Math.min(dt, 0.08));
  let { position, velocity } = state;
  while (remaining > 0) {
    const h = Math.min(remaining, 1 / 120);
    velocity += (-240 * (position - target) - 26 * velocity) * h;
    position += velocity * h;
    remaining -= h;
  }
  return { position, velocity };
}
const resting = (state: Spring, target: number) =>
  Math.abs(state.position - target) < 0.1 && Math.abs(state.velocity) < 0.1;
/** Drives the indicator with actual spring integration, not a curve. */
export function useSpringIndicator(active: string) {
  const container = useRef<HTMLDivElement>(null),
    indicator = useRef<HTMLSpanElement>(null);
  const position = useRef<Spring | null>(null),
    width = useRef<Spring | null>(null);
  const frame = useRef<number | null>(null),
    target = useRef({ position: 0, width: 0 }),
    lastTime = useRef(0);

  useLayoutEffect(() => {
    const wrapper = container.current,
      element = indicator.current;
    if (!wrapper || !element) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const render = () => {
      if (position.current && width.current) {
        element.style.transform = `translate3d(${position.current.position}px,0,0)`;
        element.style.width = `${Math.max(0, width.current.position)}px`;
      }
    };
    const stop = () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
    };
    const tick = (time: number) => {
      const dt = lastTime.current ? Math.min((time - lastTime.current) / 1000, 0.08) : 1 / 60;
      lastTime.current = time;
      position.current = stepSpring(position.current!, target.current.position, dt);
      width.current = stepSpring(width.current!, target.current.width, dt);
      if (
        resting(position.current, target.current.position) &&
        resting(width.current, target.current.width)
      ) {
        position.current = { position: target.current.position, velocity: 0 };
        width.current = { position: target.current.width, velocity: 0 };
        render();
        frame.current = null;
        return;
      }
      render();
      frame.current = requestAnimationFrame(tick);
    };
    const update = (snap = false) => {
      const selected = wrapper.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
      if (!selected) return;
      target.current = { position: selected.offsetLeft, width: selected.offsetWidth };
      if (!position.current || !width.current || reduced.matches || snap) {
        stop();
        position.current = { position: target.current.position, velocity: 0 };
        width.current = { position: target.current.width, velocity: 0 };
        render();
        return;
      }
      if (frame.current === null) {
        lastTime.current = 0;
        frame.current = requestAnimationFrame(tick);
      }
    };
    update();
    let size = [wrapper.offsetWidth, wrapper.offsetHeight];
    const onResize = () => {
      const next = [wrapper.offsetWidth, wrapper.offsetHeight];
      if (next[0] !== size[0] || next[1] !== size[1]) {
        size = next;
        update(true);
      }
    };
    const onMotionChange = () => update(true);
    const observer = new ResizeObserver(onResize);
    observer.observe(wrapper);
    reduced.addEventListener('change', onMotionChange);
    return () => {
      stop();
      observer.disconnect();
      reduced.removeEventListener('change', onMotionChange);
    };
  }, [active]);
  return { container, indicator };
}
