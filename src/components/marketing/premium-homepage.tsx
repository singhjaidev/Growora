'use client';

import Image from 'next/image';
import Link from 'next/link';
import {
  memo,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  Clock3,
  FileText,
  Globe,
  Inbox,
  Mail,
  Plus,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import { Mark } from '@/components/ui';
import s from './premium-homepage.module.css';
import { StudioVisual } from './studio-visual';

export { Closing } from './closing';

function Label({ children }: { children: ReactNode }) {
  return (
    <span className={s.label}>
      <span className={s.dot} aria-hidden="true" />
      {children}
    </span>
  );
}

function Actions() {
  return (
    <div className={s.actions}>
      <Link className={s.primary} href="/how-it-works">
        See how it works <ArrowRight size={17} />
      </Link>
      <Link className={s.secondary} href="/signup">
        Explore workspace
      </Link>
    </div>
  );
}

function Heading({
  label,
  title,
  copy,
  center = false,
}: {
  label: string;
  title: string;
  copy?: string;
  center?: boolean;
}) {
  return (
    <div className={`${s.heading} ${center ? s.center : ''}`}>
      <div>
        <Label>{label}</Label>
        <h2>{title}</h2>
      </div>
      {copy && <p>{copy}</p>}
    </div>
  );
}

function usePointerTilt(
  ref: React.RefObject<HTMLDivElement | null>,
  maxX: number,
  maxY: number,
  varX: string,
  varY: string,
) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reduced = mq.matches;
    let rect: DOMRect | null = null;
    let rafId = 0;
    let latestX = 0;
    let latestY = 0;

    const onMotionChange = () => {
      reduced = mq.matches;
    };
    const onPointerEnter = () => {
      if (!reduced) rect = el.getBoundingClientRect();
    };
    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || reduced) return;
      if (!rect) rect = el.getBoundingClientRect();
      latestX = event.clientX;
      latestY = event.clientY;
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        if (!rect || !rect.width || !rect.height) return;
        const nx = (latestX - rect.left) / rect.width - 0.5;
        const ny = (latestY - rect.top) / rect.height - 0.5;
        el.style.setProperty(varX, `${(nx * maxX).toFixed(2)}deg`);
        el.style.setProperty(varY, `${(-ny * maxY).toFixed(2)}deg`);
      });
    };
    const onPointerLeave = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      rect = null;
      el.style.setProperty(varX, '0deg');
      el.style.setProperty(varY, '0deg');
    };

    mq.addEventListener('change', onMotionChange);
    el.addEventListener('pointerenter', onPointerEnter, { passive: true });
    el.addEventListener('pointermove', onPointerMove, { passive: true });
    el.addEventListener('pointerleave', onPointerLeave, { passive: true });
    return () => {
      mq.removeEventListener('change', onMotionChange);
      el.removeEventListener('pointerenter', onPointerEnter);
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerleave', onPointerLeave);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [ref, maxX, maxY, varX, varY]);
}

function Hero() {
  const sculptureRef = useRef<HTMLDivElement>(null);
  usePointerTilt(sculptureRef, 24, 20, '--pointer-x', '--pointer-y');
  return (
    <section className={s.hero} aria-labelledby="hero-title">
      <div className={`${s.container} ${s.heroGrid}`}>
        <div className={s.heroCopy}>
          <Label>EVERY CONVERSATION HAS POTENTIAL</Label>
          <h1 id="hero-title">
            Turn more
            <br />
            enquiries into
            <br />
            <em>paying customers.</em>
          </h1>
          <p>
            Growora is a lead management workspace for service businesses and sales teams. Organise
            enquiries, assign an owner, and see the next step for every potential customer.
          </p>
          <Actions />
          <div className={s.heroNote}>
            <Check size={17} /> Built around your next step
          </div>
        </div>
        <div ref={sculptureRef} className={s.heroSculpture}>
          <div className={s.heroHalo} />
          <StudioVisual kind="cube" />
          <div className={s.heroReceipt}>
            <span className={s.iconTile}>
              <Globe size={18} />
            </span>
            <div>
              <small>01 / CAPTURED</small>
              <strong>Northline Studio</strong>
              <span>Website enquiry · £7,500</span>
            </div>
            <Check size={16} />
          </div>
          <div className={s.heroOutcome}>
            <span className={s.scoreRing}>91</span>
            <div>
              <small>02 / QUALIFIED</small>
              <strong>A promising connection.</strong>
              <span>Next step: discovery with Jamie</span>
            </div>
          </div>
          <span className={s.sculptureCaption}>FROM A FIRST HELLO. TO A CLEAR NEXT STEP.</span>
        </div>
      </div>
      <div className={`${s.container} ${s.heroRail}`}>
        <span>ONE CONNECTED WORKSPACE</span>
        <div>
          {['Capture', 'Qualify', 'Assign', 'Follow up', 'Track'].map((x, i) => (
            <span key={x}>
              {x}
              {i < 4 && <ArrowRight size={13} />}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

const ProblemCard0Body = memo(function ProblemCard0Body() {
  return (
    <>
      <div className={s.panelHeader}>
        <div className={s.panelHeaderLeft}>
          <div className={s.windowDots} aria-hidden="true">
            <span className={s.dotRed} />
            <span className={s.dotAmber} />
            <span className={s.dotGreen} />
          </div>
          <span className={s.headerDividerPipe} aria-hidden="true" />
          <span className={s.panelMetaBadge}>01 · INTAKE ARCHITECTURE</span>
          <span className={s.panelMetaSlash} aria-hidden="true">/</span>
          <strong className={s.panelTitleText}>Scattered enquiries</strong>
        </div>
        <div className={s.panelHeaderRight}>
          <span className={s.statusTagDisconnected}>
            <span className={s.pulseDotWarning} aria-hidden="true" />
            DISCONNECTED INBOXES
          </span>
          <span className={s.stepPillIndicator}>01 / 03</span>
        </div>
      </div>
      <div className={s.panelDividerLine} />
      <div className={s.panelBodyGrid}>
        <div className={s.editorialCol}>
          <span className={s.editorialKicker}>CORE OPERATIONAL FRICTION</span>
          <h3>Every enquiry arrives in a silo, leaving crucial context behind.</h3>
          <p>
            Website submissions sit in form databases, direct emails get trapped in personal
            inboxes, and spreadsheet rows fall out of sync before your team can act.
          </p>
          <div className={s.editorialMetricBadge}>
            <Globe size={14} className={s.metricIcon} />
            <span>3 disparate sources · Context fragmented across tools</span>
          </div>
        </div>
        <div className={s.canvasCol} aria-hidden="true">
          <div className={s.canvasBox}>
            <div className={s.canvasHeaderBar}>
              <span>INBOUND SOURCES</span>
              <span>STATUS</span>
            </div>
            <div className={s.scatteredStream}>
              <div className={s.scatteredItem}>
                <div className={s.scatteredIconBox}>
                  <Globe size={15} />
                </div>
                <div className={s.scatteredMeta}>
                  <strong>Website Form · Northline Studio</strong>
                  <span>“Looking to redesign agency web platform (£7,500)”</span>
                </div>
                <span className={s.scatteredBadgeWarning}>Unread</span>
              </div>
              <div className={s.scatteredItem}>
                <div className={s.scatteredIconBox}>
                  <Mail size={15} />
                </div>
                <div className={s.scatteredMeta}>
                  <strong>Direct Email · Apex Creative</strong>
                  <span>“Sarah forwarded budget inquiry to personal inbox”</span>
                </div>
                <span className={s.scatteredBadgeMuted}>Trapped in Outlook</span>
              </div>
              <div className={s.scatteredItem}>
                <div className={s.scatteredIconBox}>
                  <FileText size={15} />
                </div>
                <div className={s.scatteredMeta}>
                  <strong>Shared Sheet · Row 42</strong>
                  <span>“Manual copy-paste entry, last synced 3 days ago”</span>
                </div>
                <span className={s.scatteredBadgeError}>Out of sync</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
});

const ProblemCard1Body = memo(function ProblemCard1Body() {
  return (
    <>
      <div className={s.panelHeader}>
        <div className={s.panelHeaderLeft}>
          <div className={s.windowDots} aria-hidden="true">
            <span className={s.dotRed} />
            <span className={s.dotAmber} />
            <span className={s.dotGreen} />
          </div>
          <span className={s.headerDividerPipe} aria-hidden="true" />
          <span className={s.panelMetaBadge}>02 · TIMING CADENCE</span>
          <span className={s.panelMetaSlash} aria-hidden="true">/</span>
          <strong className={s.panelTitleText}>Missed follow-ups</strong>
        </div>
        <div className={s.panelHeaderRight}>
          <span className={s.statusTagWarning}>
            <span className={s.pulseDotAmber} aria-hidden="true" />
            COOLING DOWN · OVERDUE
          </span>
          <span className={s.stepPillIndicator}>02 / 03</span>
        </div>
      </div>
      <div className={s.panelDividerLine} />
      <div className={s.panelBodyGrid}>
        <div className={s.editorialCol}>
          <span className={s.editorialKicker}>CORE OPERATIONAL FRICTION</span>
          <h3>Warm conversations turn cold when no next action is scheduled.</h3>
          <p>
            Without an explicit follow-up scheduled and locked to an owner, inquiries lose
            momentum after the first hello. Response windows slip and clients look elsewhere.
          </p>
          <div className={s.editorialMetricBadgeWarning}>
            <Clock3 size={14} className={s.metricIconAmber} />
            <span>72h response lag · Opportunity momentum declining</span>
          </div>
        </div>
        <div className={s.canvasCol} aria-hidden="true">
          <div className={s.canvasBox}>
            <div className={s.timelineHeader}>
              <div className={s.leadRow}>
                <span className={s.leadAvatar}>MV</span>
                <div>
                  <strong>Marcus Vance</strong>
                  <small>£12,000 Studio Retainer Brief</small>
                </div>
              </div>
              <span className={s.decayBadge}>Overdue by 72h</span>
            </div>
            <div className={s.timelineSteps}>
              <div className={s.timelineStepDone}>
                <div className={s.stepBulletDone}>
                  <Check size={11} />
                </div>
                <div className={s.stepText}>
                  <span>Initial call request received</span>
                  <small>Monday 09:30 · High buyer intent</small>
                </div>
              </div>
              <div className={s.timelineStepAlert}>
                <div className={s.stepBulletAlert}>
                  <Clock3 size={11} />
                </div>
                <div className={s.stepText}>
                  <span className={s.alertStepLabel}>Discovery follow-up review</span>
                  <small className={s.alertStepTime}>Due yesterday at 14:00 · No reply sent</small>
                </div>
              </div>
            </div>
            <div className={s.coolingBarWrapper}>
              <div className={s.coolingLabels}>
                <span>Opportunity momentum</span>
                <span>Cooling fast (28%)</span>
              </div>
              <div className={s.coolingBarTrack}>
                <div className={s.coolingBarFill} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
});

const ProblemCard2Body = memo(function ProblemCard2Body() {
  return (
    <>
      <div className={s.panelHeader}>
        <div className={s.panelHeaderLeft}>
          <div className={s.windowDots} aria-hidden="true">
            <span className={s.dotRed} />
            <span className={s.dotAmber} />
            <span className={s.dotGreen} />
          </div>
          <span className={s.headerDividerPipe} aria-hidden="true" />
          <span className={s.panelMetaBadge}>03 · TEAM ACCOUNTABILITY</span>
          <span className={s.panelMetaSlash} aria-hidden="true">/</span>
          <strong className={s.panelTitleText}>Unclear ownership</strong>
        </div>
        <div className={s.panelHeaderRight}>
          <span className={s.statusTagError}>
            <span className={s.pulseDotRed} aria-hidden="true" />
            UNASSIGNED OPPORTUNITY
          </span>
          <span className={s.stepPillIndicator}>03 / 03</span>
        </div>
      </div>
      <div className={s.panelDividerLine} />
      <div className={s.panelBodyGrid}>
        <div className={s.editorialCol}>
          <span className={s.editorialKicker}>CORE OPERATIONAL FRICTION</span>
          <h3>When everyone owns the lead, nobody takes the next step.</h3>
          <p>
            When an opportunity arrives without a named owner, team members assume someone
            else is on it. Enquiries stall in Slack threads and inbox blind spots.
          </p>
          <div className={s.editorialMetricBadgeError}>
            <Users size={14} className={s.metricIconRed} />
            <span>3 team views · 0 assigned owners · Silent handoff failure</span>
          </div>
        </div>
        <div className={s.canvasCol} aria-hidden="true">
          <div className={s.canvasBox}>
            <div className={s.ownershipRow}>
              <div className={s.ownershipLeadMeta}>
                <strong>Elena Rostova</strong>
                <span>Enterprise Consulting Opportunity</span>
              </div>
              <div className={s.unassignedPill}>
                <span className={s.unassignedAvatar}>?</span>
                <span>Unassigned</span>
              </div>
            </div>
            <div className={s.slackNoteBubble}>
              <span className={s.slackUserTag}>@team</span>
              <p>“Who is picking up Elena’s enquiry from yesterday?”</p>
            </div>
            <div className={s.ownershipAudit}>
              <div className={s.auditAvatars}>
                <span className={s.miniAvatar}>JL</span>
                <span className={s.miniAvatar}>SC</span>
                <span className={s.miniAvatar}>RM</span>
              </div>
              <span className={s.auditText}>3 team members viewed · 0 owners assigned</span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
});

function Problems() {
  const sectionRef = useRef<HTMLElement>(null);
  const card0Ref = useRef<HTMLElement>(null);
  const card1Ref = useRef<HTMLElement>(null);
  const card2Ref = useRef<HTMLElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    let rafId = 0;
    let isNearby = false;
    let isDesktop = window.innerWidth >= 900;
    let scrollDistance = el.offsetHeight - window.innerHeight;
    let midY = window.innerHeight * 0.45;

    const measure = () => {
      isDesktop = window.innerWidth >= 900;
      scrollDistance = el.offsetHeight - window.innerHeight;
      midY = window.innerHeight * 0.45;
    };

    const update = () => {
      rafId = 0;
      if (isDesktop) {
        if (scrollDistance <= 0) return;
        const rect = el.getBoundingClientRect();
        const progress = Math.max(0, Math.min(1, -rect.top / scrollDistance));
        const next = progress >= 0.65 ? 2 : progress >= 0.32 ? 1 : 0;
        setActiveIndex((prev) => (prev !== next ? next : prev));
      } else {
        const cards = [card0Ref.current, card1Ref.current, card2Ref.current];
        let closestIndex = 0;
        let closestDist = Infinity;
        for (let idx = 0; idx < cards.length; idx++) {
          const card = cards[idx];
          if (!card) continue;
          const r = card.getBoundingClientRect();
          const dist = Math.abs(r.top + r.height * 0.5 - midY);
          if (dist < closestDist) {
            closestDist = dist;
            closestIndex = idx;
          }
        }
        setActiveIndex((prev) => (prev !== closestIndex ? closestIndex : prev));
      }
    };

    const onScroll = () => {
      if (!isNearby || rafId) return;
      rafId = requestAnimationFrame(update);
    };

    const onResize = () => {
      measure();
      if (isNearby && !rafId) rafId = requestAnimationFrame(update);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        isNearby = entry.isIntersecting;
        if (isNearby && !rafId) rafId = requestAnimationFrame(update);
      },
      { rootMargin: '240px 0px' },
    );
    observer.observe(el);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    update();

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  const getCardClass = (idx: number) => {
    const diff = idx - activeIndex;
    if (diff === 0) return `${s.stackedCard} ${s.cardFront}`;
    if (diff === 1) return `${s.stackedCard} ${s.cardBehind1}`;
    if (diff === 2) return `${s.stackedCard} ${s.cardBehind2}`;
    if (diff === -1) return `${s.stackedCard} ${s.cardPast1}`;
    return `${s.stackedCard} ${s.cardPast2}`;
  };

  return (
    <section
      ref={sectionRef}
      className={s.problemsSection}
      id="friction"
      aria-labelledby="friction-title"
    >
      <div className={s.problemsStickyStage}>
        <div className={s.problemsContainer}>
          <div className={s.problemsHeading}>
            <Label>GOOD ENQUIRIES DESERVE BETTER</Label>
            <h2 id="friction-title">Every missed follow-up is a missed opportunity.</h2>
            <p className={s.problemsSubtitle}>
              When inbound channels, response timing, and team responsibilities live in silos,
              promising conversations fall through the cracks before they even start.
            </p>
          </div>

          <div className={s.focusTrack} role="tablist" aria-label="Friction stages">
            {[
              { step: '01', title: 'Scattered enquiries' },
              { step: '02', title: 'Missed follow-ups' },
              { step: '03', title: 'Unclear ownership' },
            ].map((item, idx) => (
              <button
                key={item.step}
                type="button"
                role="tab"
                id={`friction-tab-${idx}`}
                aria-selected={activeIndex === idx}
                aria-controls={`friction-card-${idx}`}
                className={`${s.focusPill} ${activeIndex === idx ? s.focusPillActive : ''}`}
                onClick={() => setActiveIndex(idx)}
              >
                <span className={s.focusPillNumber}>{item.step}</span>
                <span>{item.title}</span>
                <span className={s.focusPillDot} aria-hidden="true" />
              </button>
            ))}
          </div>

          <div className={s.stackedStage}>
            <article
              ref={card0Ref}
              id="friction-card-0"
              role="tabpanel"
              aria-labelledby="friction-tab-0"
              className={getCardClass(0)}
              onClick={() => setActiveIndex(0)}
            >
              <ProblemCard0Body />
            </article>
            <article
              ref={card1Ref}
              id="friction-card-1"
              role="tabpanel"
              aria-labelledby="friction-tab-1"
              className={getCardClass(1)}
              onClick={() => setActiveIndex(1)}
            >
              <ProblemCard1Body />
            </article>
            <article
              ref={card2Ref}
              id="friction-card-2"
              role="tabpanel"
              aria-labelledby="friction-tab-2"
              className={getCardClass(2)}
              onClick={() => setActiveIndex(2)}
            >
              <ProblemCard2Body />
            </article>
          </div>
        </div>
      </div>
    </section>
  );
}

function ConnectedSystemCard() {
  const cardRef = useRef<HTMLDivElement>(null);
  usePointerTilt(cardRef, -8, 10, '--card-y', '--card-x');
  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    let visible = false;
    const sync = () => {
      el.dataset.running = String(visible && !document.hidden);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(el);
    document.addEventListener('visibilitychange', sync);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);

  return (
    <div ref={cardRef} className={s.connectedCard} data-running="false">
      <div className={s.connectedCardTop}>
        <Mark />
        <span>THE CONNECTED WORKSPACE</span>
        <span className={s.connectedIndicator} />
      </div>
      <div className={s.recordStage}>
        <div className={s.recordAssembly}>
          <div className={s.recordSpine} aria-hidden="true" />
          {[
            {
              icon: Inbox,
              label: '01 / CAPTURE',
              title: 'One enquiry. Every detail.',
              detail: 'Northline Studio',
              meta: 'Brief + budget + source',
              tag: 'Received',
            },
            {
              icon: SlidersHorizontal,
              label: '02 / QUALIFY',
              title: 'The right fit comes into focus.',
              detail: 'Budget & timing aligned',
              meta: 'Owner: Jamie Lee',
              tag: 'Matched',
            },
            {
              icon: CalendarDays,
              label: '03 / CONNECT',
              title: 'A next step with context.',
              detail: 'Discovery conversation',
              meta: 'Original brief attached',
              tag: 'Prepared',
            },
          ].map((item, i) => (
            <div
              key={item.label}
              className={s.recordPlane}
              style={{ '--layer': i, '--phase': `${i * 6}s` } as CSSProperties}
            >
              <div className={s.recordPlaneHeader}>
                <item.icon size={18} />
                <span>{item.label}</span>
                <small>{item.tag}</small>
              </div>
              <strong>{item.title}</strong>
              <div className={s.recordPlaneDetails}>
                <span>{item.detail}</span>
                <span>{item.meta}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className={s.connectedCardFoot}>
        <span>
          <Check size={16} /> One shared record
        </span>
        <span>
          Context carried forward <ArrowRight size={15} />
        </span>
      </div>
    </div>
  );
}

function CubeSection() {
  return (
    <section className={s.cinematic} id="connected-system">
      <div className={`${s.container} ${s.systemGrid}`}>
        <div className={s.systemCopy}>
          <Label>CONNECTED ON THE INSIDE</Label>
          <h2>One enquiry. A clear path forward.</h2>
          <p>
            From the first hello to the next conversation, keep your team working from the same
            story.
          </p>
          <ol className={s.systemSteps}>
            {[
              [
                'Capture the whole story',
                'The brief, source and budget arrive in one lead record.',
              ],
              [
                'Give it direction',
                'Qualification criteria surface the fit. An owner takes responsibility.',
              ],
              [
                'Keep the next step moving',
                'A follow-up is prepared with the original context intact.',
              ],
            ].map(([title, copy], i) => (
              <li key={title}>
                <span>0{i + 1}</span>
                <div>
                  <strong>{title}</strong>
                  <p>{copy}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <ConnectedSystemCard />
      </div>
    </section>
  );
}

function Company() {
  const sectionRef = useRef<HTMLElement>(null);
  const imageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const imageWrap = imageRef.current;
    if (!section || !imageWrap) return;

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mediaQuery.matches) return;

    let rafId = 0;
    let isNearby = false;
    let viewportHeight = window.innerHeight;

    const updateScale = () => {
      rafId = 0;
      const rect = section.getBoundingClientRect();
      if (rect.bottom > 0 && rect.top < viewportHeight) {
        const progress = Math.min(
          Math.max((viewportHeight - rect.top) / (viewportHeight + rect.height * 0.5), 0),
          1,
        );
        const scale = 1.055 - 0.055 * progress;
        imageWrap.style.transform = `scale3d(${scale.toFixed(4)}, ${scale.toFixed(4)}, 1)`;
      }
    };

    const onScroll = () => {
      if (!isNearby || rafId) return;
      rafId = requestAnimationFrame(updateScale);
    };

    const onResize = () => {
      viewportHeight = window.innerHeight;
      if (isNearby && !rafId) rafId = requestAnimationFrame(updateScale);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        isNearby = entry.isIntersecting;
        if (isNearby && !rafId) rafId = requestAnimationFrame(updateScale);
      },
      { rootMargin: '150px 0px' },
    );

    observer.observe(section);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    updateScale();

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      className={s.teamPhoto_section}
      id="about-growora"
      aria-labelledby="company-title"
    >
      <div className={s.teamPhoto_visualCol} aria-hidden="true">
        <div className={s.teamPhoto_imageWrapper} ref={imageRef}>
          <Image
            src="/images/growora-team-collaboration.webp"
            alt="Growora team collaborating around a laptop in a modern green workspace"
            fill
            sizes="(max-width: 768px) 100vw, 72vw"
            className={s.teamPhoto_image}
            priority={false}
          />
        </div>
        <div className={s.teamPhoto_blendLeft} />
        <div className={s.teamPhoto_blendBottom} />
        <div className={s.teamPhoto_blendTop} />
      </div>

      <div className={s.teamPhoto_container}>
        <div className={s.teamPhoto_contentCol}>
          <div className={s.teamPhoto_eyebrow}>
            <span className={s.teamPhoto_eyebrowDot} aria-hidden="true" />
            <span>BUILT FOR CUSTOMER-FOCUSED TEAMS</span>
          </div>

          <h2 id="company-title" className={s.teamPhoto_heading}>
            Your enquiries.
            <br />
            Your team.
            <br />
            <em className={s.teamPhoto_headingEm}>One place to move forward.</em>
          </h2>

          <p className={s.teamPhoto_description}>
            Growora brings customer enquiries, the people responsible, and the next action into
            one shared workspace. So a promising conversation always has somewhere to go.
          </p>

          <div className={s.teamPhoto_actions}>
            <Link href="/how-it-works" className={s.teamPhoto_primaryBtn}>
              <span>See how it works</span>
              <ArrowUpRight size={15} />
            </Link>
            <Link href="#features" className={s.teamPhoto_ghostLink}>
              <span>Explore the workspace</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

const plans = [
  {
    name: 'Starter',
    price: 29,
    copy: 'For a solo business owner organising enquiries and managing their own pipeline.',
    features: [
      '250 leads per month',
      '3 capture forms',
      'Lead scoring & pipeline',
      '1 workspace member',
    ],
  },
  {
    name: 'Growth',
    price: 79,
    copy: 'For a small team sharing lead ownership and building repeatable follow-up workflows.',
    features: [
      '2,000 leads per month',
      'Unlimited capture forms',
      'Custom automation flows',
      '5 workspace members',
    ],
  },
  {
    name: 'Scale',
    price: 179,
    copy: 'For a larger team managing higher enquiry volumes across several pipelines.',
    features: [
      '10,000 leads per month',
      'Advanced routing rules',
      'Multiple team pipelines',
      '20 workspace members',
    ],
  },
];

function Pricing() {
  const [annual, setAnnual] = useState(false);
  return (
    <section className={`${s.section} ${s.pricingSection}`} id="pricing">
      <div className={s.container}>
        <Heading
          label="START FOCUSED. GROW WITH INTENT."
          title="Simple plans for every stage of growth."
          copy="Choose by your monthly enquiry volume and the number of people managing it. Each plan lists its lead allowance, team size and the tools included."
          center
        />
        <div className={s.billing} role="group" aria-label="Billing preference">
          <button aria-pressed={!annual} onClick={() => setAnnual(false)}>
            Monthly
          </button>
          <button aria-pressed={annual} onClick={() => setAnnual(true)}>
            Yearly <span>Save ~20%</span>
          </button>
        </div>
        <div className={s.planGrid}>
          {plans.map((p, i) => (
            <article key={p.name} className={`${s.plan} ${i === 1 ? s.growthPlan : ''}`}>
              <div className={s.planLabel}>
                {i === 1
                  ? 'A LITTLE MORE MOMENTUM'
                  : i === 0
                    ? 'MAKE A STRONG START'
                    : 'ROOM FOR WHAT’S NEXT'}
                {i === 1 && <span>Recommended</span>}
              </div>
              <h3>{p.name}</h3>
              <p>{p.copy}</p>
              <div className={s.price}>
                <strong>£{Math.round(p.price * (annual ? 0.8 : 1))}</strong>
                <span>/ month</span>
              </div>
              <small>
                {annual
                  ? `£${Math.round(p.price * 0.8) * 12} billed yearly · per workspace`
                  : 'Billed monthly · per workspace'}
              </small>
              <ul>
                {p.features.map((x) => (
                  <li key={x}>
                    <Check size={15} />
                    {x}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
        <p className={s.pricingNote}>
          Lead allowances are shown per month; workspace members are the people on your team with
          access. Yearly prices show the monthly equivalent, with the full year billed together.
          Plans are a preview of the proposed offering. Live subscriptions are not available yet.
        </p>
      </div>
    </section>
  );
}

const faqs = [
  [
    'What does Growora do?',
    'Growora is a lead management workspace for businesses that sell services or projects. It keeps customer enquiries, project details, team ownership and next actions together so you can follow each opportunity from first contact to a decision.',
  ],
  [
    'Who is Growora for?',
    'Service businesses, small sales teams, agencies and consultants who want a clearer way to manage enquiries and move promising conversations forward.',
  ],
  [
    'How does lead management work?',
    'An enquiry becomes a record with the project details, an owner and a pipeline stage. The walkthrough shows how those details stay connected as the conversation moves forward.',
  ],
  [
    'What can I automate?',
    'Growora is designed to support qualification, assignment and follow-up workflows. The walkthrough explains those steps using sample information; it does not run automations or send messages.',
  ],
  [
    'Can I connect my existing tools?',
    'Live integrations are not available in this preview. The walkthrough focuses on how an enquiry and its next actions stay connected.',
  ],
  [
    'Is there a free trial? How does pricing work?',
    'The walkthrough is free to explore without an account. Starter, Growth and Scale show the proposed plan structure; subscriptions and live billing are not available yet.',
  ],
];

function FAQ() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section className={s.faqSection} id="faq">
      <div className={`${s.container} ${s.faqLayout}`}>
        <div className={s.faqStickyCol}>
          <div className={s.faqHeadingGreenCard}>
            <Label>A LITTLE CLARITY</Label>
            <h2>
              A few things
              <br />
              worth knowing.
            </h2>
            <p className={s.bodyCopy}>Get to know the workspace and what you can explore today.</p>
          </div>
        </div>
        <div className={s.faqList}>
          {faqs.map(([q, a], i) => (
            <article key={q} data-open={open === i}>
              <h3>
                <button
                  aria-expanded={open === i}
                  aria-controls={`premium-answer-${i}`}
                  id={`premium-question-${i}`}
                  onClick={() => setOpen(open === i ? null : i)}
                >
                  <span>{q}</span>
                  <Plus size={20} />
                </button>
              </h3>
              <div
                className={s.faqAnswer}
                id={`premium-answer-${i}`}
                role="region"
                aria-labelledby={`premium-question-${i}`}
                aria-hidden={open !== i}
                inert={open !== i}
              >
                <div>
                  <p>{a}</p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function PremiumHomepage() {
  return (
    <div className={s.home}>
      <Hero />
      <Problems />
      <CubeSection />
      <Company />
      <Pricing />
      <FAQ />
    </div>
  );
}
