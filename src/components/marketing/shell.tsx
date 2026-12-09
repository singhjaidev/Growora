'use client';
import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowUpRight } from 'lucide-react';
import { Logo, Mark } from '@/components/ui';
import { Closing } from './closing';
import { SmoothScroll } from './smooth-scroll';
import shellStyles from './shell.module.css';

export { Closing as FinalCTA };
export function Header() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const scrolledRef = useRef(false);

  useEffect(() => {
    let rafId = 0;
    const sync = () => {
      rafId = 0;
      const next = window.scrollY > 20;
      if (next !== scrolledRef.current) {
        scrolledRef.current = next;
        setScrolled(next);
      }
    };
    const handleScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(sync);
    };
    sync();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  const navLinks = [
    { label: 'Product', href: '/product' },
    { label: 'Solutions', href: '/solutions' },
    { label: 'Integrations', href: '/integrations' },
    { label: 'Pricing', href: '/pricing' },
  ];

  return (
    <header
      className={`site-header ${shellStyles.header} ${scrolled ? shellStyles.headerScrolled : ''}`}
    >
      <div className="container nav-inner">
        <Logo />
        <nav aria-label="Main navigation" className={shellStyles.simpleNav}>
          <Link href="/" aria-current={pathname === '/' ? 'page' : undefined}>
            Home
          </Link>
          {navLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={pathname === item.href ? 'page' : undefined}
            >
              {item.label}
            </Link>
          ))}
          <Link
            href="/how-it-works"
            className={shellStyles.navCta}
            aria-current={pathname === '/how-it-works' ? 'page' : undefined}
          >
            See how it works <ArrowUpRight size={15} />
          </Link>
        </nav>
      </div>
    </header>
  );
}
export function Footer() {
  const pathname = usePathname();

  const navLinks = [
    { label: 'Product', href: '/product' },
    { label: 'Solutions', href: '/solutions' },
    { label: 'Integrations', href: '/integrations' },
    { label: 'Pricing', href: '/pricing' },
    { label: 'See how it works', href: '/how-it-works' },
  ];

  return (
    <footer className={`footer ${shellStyles.footer}`}>
      <div className={shellStyles.container}>
        <div className="footer-top">
          <div>
            <Logo />
            <p>Capture the interest. Keep the context. Turn conversations into opportunities.</p>
            <span className="micro">One connected lead workspace.</span>
          </div>
          <div>
            <p className="kicker">Platform</p>
            {navLinks.slice(0, 3).map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={pathname === item.href ? 'page' : undefined}
              >
                {item.label}
              </Link>
            ))}
          </div>
          <div>
            <p className="kicker">Explore</p>
            <Link href="/" aria-current={pathname === '/' ? 'page' : undefined}>
              Home
            </Link>
            <Link href="/pricing" aria-current={pathname === '/pricing' ? 'page' : undefined}>
              Pricing
            </Link>
            <Link
              href="/how-it-works"
              aria-current={pathname === '/how-it-works' ? 'page' : undefined}
            >
              See how it works
            </Link>
          </div>
          <div>
            <p className="kicker">Made for your next step</p>
            <p>For service businesses, agencies and teams built on customer conversations.</p>
          </div>
        </div>
        {/* Big Growora Brand Wordmark (centered above copyright row) */}
        <div className={shellStyles.footerBrandBlock} aria-hidden="true">
          <div className={shellStyles.footerBrandWordmark}>
            <span>growora</span>
            <span className={shellStyles.footerBrandDot}>.</span>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Growora. Built with intent.</span>
          <span>
            <i className="live-dot" /> Every lead deserves a next step.
          </span>
          <a href="#main" aria-label="Back to top">
            <Mark />
          </a>
        </div>
      </div>
    </footer>
  );
}
export function MarketingShell({ children }: { children: React.ReactNode }) {
  return (
    <div className={shellStyles.marketingShell}>
      <SmoothScroll />
      <Header />
      <main id="main" className="marketing-main">
        {children}
      </main>
      <Closing />
      <Footer />
    </div>
  );
}
