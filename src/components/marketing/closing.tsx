import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Mark } from '@/components/ui';
import s from './shell.module.css';

export function Closing() {
  return (
    <section className={s.closingSection}>
      <div className={s.container}>
        <div className={s.closingWhiteCard}>
          <div className={s.closingGrid}>
            <div className={s.closingCopy}>
              <span className={s.label}>
                <span className={s.dot} aria-hidden="true" />
                YOUR NEXT CHAPTER STARTS WITH A CONVERSATION
              </span>
              <h2>
                Give every opportunity
                <br />a better chance.
              </h2>
              <p>A little less friction. A little more forward.</p>
              <div className={s.actions}>
                <Link className={s.primary} href="/how-it-works">
                  See how it works <ArrowRight size={17} />
                </Link>
                <Link className={s.secondary} href="/signup">
                  Explore workspace
                </Link>
              </div>
            </div>
            <div className={s.closingEmblemStage} aria-hidden="true">
              <div className={s.closingEmblemOuter}>
                <div className={s.closingEmblemMid}>
                  <div className={s.closingEmblemBadge}>
                    <Mark className={s.closingEmblemIcon} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
