import { useState } from 'react';
import { CircleCheck, Timer, ScanLine } from 'lucide-react';
import athlete from '../../assets/pushup.png';

const joints = [
  [482, 665],
  [570, 459],
  [390, 446],
  [787, 503],
  [1068, 518],
  [1401, 533],
];

export function WorkoutPreview() {
  const [overlay, setOverlay] = useState(true);
  return (
    <figure
      className="preview"
      data-overlay={overlay}
      aria-label="Example workout preview with side-view pose tracking, timer and rep count"
    >
      <div className="feed">
        <img src={athlete} alt="Athlete performing a push-up in side view" loading="lazy" />
        <svg className="pose" viewBox="0 0 1536 1024" aria-hidden="true">
          <polyline points={joints.join(' ')} fill="none" stroke="currentColor" strokeWidth="5" />
          {joints.map(([x, y]) => (
            <g key={x}>
              <circle cx={x} cy={y} r="25" fill="currentColor" opacity=".25" />
              <circle cx={x} cy={y} r="11" fill="currentColor" stroke="white" strokeWidth="4" />
            </g>
          ))}
        </svg>
        <div className="frame" aria-hidden="true" />
        <div className="demo-controls">
          <span>
            <Timer size="1.1em" />
            00:42
          </span>
          <button
            aria-label="Pose overlay"
            aria-pressed={overlay}
            title={overlay ? 'Hide pose overlay' : 'Show pose overlay'}
            onClick={() => setOverlay(!overlay)}
          >
            <ScanLine size={19} />
          </button>
        </div>
      </div>
      <figcaption>
        <span className="float-tag tracking-label">
          <i />
          Overlay {overlay ? 'on' : 'off'}
        </span>
        <span className="float-tag demo-count">
          <b className="sport">12</b> Reps
        </span>
        <span className="float-tag form-label">
          <CircleCheck size="1.45em" />
          Example set
        </span>
      </figcaption>
    </figure>
  );
}
