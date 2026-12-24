import { describe, it, expect } from 'vitest';
import { stepSpring, type Spring } from './useSpringIndicator';
describe('damped spring', () => {
  it('converges to the latest target and remains stable', () => {
    let s: Spring = { position: 0, velocity: 0 };
    for (let i = 0; i < 20; i++) s = stepSpring(s, 100, 1 / 60);
    for (let i = 0; i < 180; i++) s = stepSpring(s, 45, i === 0 ? 0.08 : 1 / 60);
    expect(s.position).toBeCloseTo(45, 2);
    expect(s.velocity).toBeCloseTo(0, 2);
  });
});
