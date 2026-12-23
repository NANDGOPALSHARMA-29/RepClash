import { useRef } from 'react';
import { useCountUp } from 'react-countup';
import { useReducedMotion } from 'motion/react';

function AnimatedNumber({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null!);
  useCountUp({ ref, end: value, duration: 0.65, separator: ',' });
  return <span aria-hidden ref={ref} />;
}

export function StatNumber({ value }: { value: number }) {
  const reduced = useReducedMotion();
  if (reduced || !value) return <>{value.toLocaleString()}</>;
  return (
    <span className="tabular-nums">
      <span className="sr-only">{value.toLocaleString()}</span>
      <AnimatedNumber key={value} value={value} />
    </span>
  );
}
