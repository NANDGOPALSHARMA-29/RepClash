import '@fontsource-variable/saira/standard-italic.css';
import { BRAND_NAME } from '../../lib/brand';
import './logo.css';

export function Logo({ animated = false }: { animated?: boolean }) {
  return (
    <span className="brand-logo" role="img" aria-label={BRAND_NAME}>
      <img src={animated ? '/logo-icon.svg#reps' : '/logo-icon.svg'} width={32} height={32} alt="" />
      <span>{BRAND_NAME.slice(0, 3)}<span>{BRAND_NAME.slice(3)}</span></span>
    </span>
  );
}
