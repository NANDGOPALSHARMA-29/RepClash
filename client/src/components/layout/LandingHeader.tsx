import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X, ArrowRight } from 'lucide-react';
import { BrandMark } from '../ui/BrandMark';

const sections = [
  ['home', 'Home'],
  ['how', 'How It Works'],
  ['features', 'Features'],
  ['privacy', 'Privacy'],
];
export function LandingLinks({ current }: { current?: string }) {
  return (
    <>
      {sections.map(([id, label]) => (
        <a key={id} href={'#' + id} aria-current={current === id ? 'location' : undefined}>
          {label}
        </a>
      ))}
    </>
  );
}

export function LandingHeader({ signedIn, start }: { signedIn: boolean; start: string }) {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('home');
  const ref = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const targets = [...document.querySelectorAll<HTMLElement>('.landing main section[id]')];
    function update() {
      ref.current?.classList.toggle('scrolled', scrollY > 12);
      const section = targets
        .filter((el) => el.getBoundingClientRect().top <= Math.min(240, innerHeight * 0.35))
        .at(-1);
      setCurrent(section?.id ?? 'home');
    }
    function outside(e: PointerEvent) {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    }
    const desktop = matchMedia('(min-width: 850px)');
    function close() {
      setOpen(false);
    }
    desktop.addEventListener('change', close);
    window.addEventListener('pointerdown', outside);
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
    return () => {
      desktop.removeEventListener('change', close);
      window.removeEventListener('pointerdown', outside);
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);
  const account = (
    <Link to={signedIn ? '/dashboard' : '/login'}>{signedIn ? 'Overview' : 'Login'}</Link>
  );
  return (
    <header
      className="site-nav"
      ref={ref}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          setOpen(false);
          trigger.current?.focus();
        }
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <div className="wrap">
        <a className="brand-link" href="#home" onClick={() => setOpen(false)}>
          <BrandMark animated />
        </a>
        <nav aria-label="Main">
          <LandingLinks current={current} />
        </nav>
        <div className="nav-actions">
          {account}
          <Link className="action small" to={start}>
            Get Started <ArrowRight size={17} />
          </Link>
          <button
            ref={trigger}
            aria-label="Navigation menu"
            aria-controls="mobile-links"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      <nav
        id="mobile-links"
        aria-label="Mobile"
        inert={!open}
        className={open ? 'expanded' : ''}
        onClick={() => setOpen(false)}
      >
        <LandingLinks current={current} />
        {account}
      </nav>
    </header>
  );
}
