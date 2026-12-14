import { useEffect, useRef, useState } from 'react';
import { type ActionId, type ExpressionId } from '../engine/core/character';
import { inferActivity, sampleActivityMotion, type ActivityOptions, type MotionFrame } from '../engine/core/activities';

export function useReducedMotion() {
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => { if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return; const query = window.matchMedia('(prefers-reduced-motion: reduce)'); const update = () => setReduced(query.matches); query.addEventListener('change', update); return () => query.removeEventListener('change', update); }, []);
  return reduced;
}
/** Explicit pause freezes clock and pose, including pointer tracking. */
export function useMotion(playing: boolean, action: ActionId, actionKey: number, reduced: boolean, expression: ExpressionId, responseKey: string | number, resumeAction?: ActionId, options: ActivityOptions = {}): MotionFrame {
  const clock = useRef(0), start = useRef(0), responseStart = useRef(0), last = useRef<number | null>(null);
  const randomSeed = useRef(0);
  const activity = options.activity ?? inferActivity(resumeAction ?? action, expression), cycleExpressions = options.cycleExpressions ?? true, size = options.size ?? 96;
  const [pose, setPose] = useState<MotionFrame>(() => sampleActivityMotion(0, 'idle', 0, expression, 0, true, { activity, cycleExpressions, size }));
  useEffect(() => { randomSeed.current = Math.floor(Math.random() * 0x100000000); }, []);
  useEffect(() => { start.current = clock.current; }, [action, actionKey]);
  useEffect(() => { responseStart.current = clock.current; setPose(sampleActivityMotion(0, 'idle', 0, expression, 0, true, { activity, cycleExpressions, size })); }, [expression, responseKey, activity]);
  useEffect(() => {
    last.current = null;
    let raf = 0;
    const frame = (now: number) => {
      if (document.hidden) { last.current = null; raf = requestAnimationFrame(frame); return; }
      if (last.current !== null) clock.current += Math.min((now - last.current) / 1000, 0.05);
      last.current = now;
      const elapsed = clock.current - start.current;
      const activeAction = action === 'hello' && elapsed >= 1.4 ? resumeAction ?? action : action;
      setPose(sampleActivityMotion(clock.current, activeAction, elapsed, expression, clock.current - responseStart.current, reduced, { activity, cycleExpressions, size, randomSeed: randomSeed.current }));
      raf = requestAnimationFrame(frame);
    };
    if (playing && !reduced) raf = requestAnimationFrame(frame);
    if (reduced) setPose(sampleActivityMotion(0, action, 0, expression, 0, true, { activity, cycleExpressions, size }));
    return () => cancelAnimationFrame(raf);
  }, [playing, reduced, action, actionKey, expression, responseKey, resumeAction, activity, cycleExpressions, size]);
  return pose;
}
