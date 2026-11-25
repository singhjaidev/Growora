'use client';
import Image from 'next/image';
import Link from 'next/link';
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
  type PointerEvent,
} from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  CircleCheck,
  Clock3,
  Mail,
  Globe,
  LayoutDashboard,
  SlidersHorizontal,
  Users,
  Inbox,
  Plus,
  MoreHorizontal,
  Sparkles,
  GitBranch,
  BarChart3,
  CalendarDays,
  FileText,
} from 'lucide-react';
import { Mark, Dialog, tabKeyboard } from '@/components/ui';
import s from './premium-homepage.module.css';
import { StudioVisual } from './studio-visual';
import { FlowingRibbon } from './flowing-ribbon';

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
function Avatar({ name = 'JL' }: { name?: string }) {
  return <span className={s.avatar}>{name}</span>;
}
function DemoLabel({ children = 'Your workspace' }: { children?: ReactNode }) {
  return (
    <span className={s.demoLabel}>
      <i />
      {children}
    </span>
  );
}
function MiniLead({
  name,
  company,
  value,
  priority = false,
  owner,
}: {
  name: string;
  company: string;
  value: string;
  priority?: boolean;
  owner?: string;
}) {
  return (
    <div className={s.miniLead}>
      <div>
        <span className={s.companyIcon}>{company.slice(0, 1)}</span>
        <MoreHorizontal size={14} />
      </div>
      <strong>{company}</strong>
      <span>{name}</span>
      <div>
        <b>{value}</b>
        <Avatar name={owner ?? (priority ? 'JL' : 'SC')} />
      </div>
      <small className={priority ? s.priority : s.tag}>
        {priority ? '↗ High priority' : 'Discovery call'}
      </small>
    </div>
  );
}
function Hero() {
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
        <div
          className={s.heroSculpture}
          onPointerMove={(event) => {
            if (
              event.pointerType !== 'mouse' ||
              window.matchMedia('(prefers-reduced-motion: reduce)').matches
            )
              return;
            const bounds = event.currentTarget.getBoundingClientRect();
            const x = (event.clientX - bounds.left) / bounds.width - 0.5;
            const y = (event.clientY - bounds.top) / bounds.height - 0.5;
            event.currentTarget.style.setProperty('--pointer-x', `${x * 24}deg`);
            event.currentTarget.style.setProperty('--pointer-y', `${-y * 20}deg`);
          }}
          onPointerLeave={(event) => {
            event.currentTarget.style.setProperty('--pointer-x', '0deg');
            event.currentTarget.style.setProperty('--pointer-y', '0deg');
          }}
        >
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
export function PremiumHomepage() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.setAttribute('data-visible', 'true');
            observer.unobserve(e.target);
          }
        });
      },
      { threshold: 0.12 },
    );
    el.querySelectorAll('[data-reveal]').forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);
  return (
    <div className={s.home} ref={root}>
      <Hero />
      <Problems />
      <CubeSection />
      <Company />
      <Pricing />
      <FAQ />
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
function Company() {
  const sectionRef = useRef<HTMLElement>(null);
  const imageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mediaQuery.matches) return;

    let rafId: number;
    const updateScale = () => {
      const section = sectionRef.current;
      const imageWrap = imageRef.current;
      if (!section || !imageWrap) return;

      const rect = section.getBoundingClientRect();
      const viewportHeight = window.innerHeight;

      if (rect.bottom > 0 && rect.top < viewportHeight) {
        const progress = Math.min(
          Math.max((viewportHeight - rect.top) / (viewportHeight + rect.height * 0.5), 0),
          1,
        );
        const scale = 1.055 - 0.055 * progress;
        imageWrap.style.transform = `scale(${scale.toFixed(4)})`;
      }
    };

    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(updateScale);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    updateScale();

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      className={s.teamPhoto_section}
      id="about-growora"
      aria-labelledby="company-title"
    >
      {/* Right Photographic Visual: Stretched all the way to the far right corner of the section */}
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
        {/* Edge dissolving gradient overlays matching the target reference */}
        <div className={s.teamPhoto_blendLeft} />
        <div className={s.teamPhoto_blendBottom} />
        <div className={s.teamPhoto_blendTop} />
      </div>

      {/* Left Content Container: Aligned with the navbar container */}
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

function Problems() {
  const sectionRef = useRef<HTMLElement>(null);
  const card0Ref = useRef<HTMLElement>(null);
  const card1Ref = useRef<HTMLElement>(null);
  const card2Ref = useRef<HTMLElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    let rafId: number | null = null;

    const onScroll = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;

        // Desktop scroll progress
        if (window.innerWidth >= 900) {
          const rect = el.getBoundingClientRect();
          const scrollDistance = el.offsetHeight - window.innerHeight;
          if (scrollDistance <= 0) return;

          // Normalized scroll position through this contained section
          const progress = Math.max(0, Math.min(1, -rect.top / scrollDistance));

          let next = 0;
          if (progress >= 0.65) {
            next = 2;
          } else if (progress >= 0.32) {
            next = 1;
          } else {
            next = 0;
          }

          setActiveIndex((prev) => (prev !== next ? next : prev));
        } else {
          // Mobile: focus card closest to center of viewport
          const cards = [card0Ref.current, card1Ref.current, card2Ref.current];
          const midY = window.innerHeight * 0.45;
          let closestIndex = 0;
          let closestDist = Infinity;

          cards.forEach((card, idx) => {
            if (!card) return;
            const r = card.getBoundingClientRect();
            const cardMid = r.top + r.height / 2;
            const dist = Math.abs(cardMid - midY);
            if (dist < closestDist) {
              closestDist = dist;
              closestIndex = idx;
            }
          });

          setActiveIndex((prev) => (prev !== closestIndex ? closestIndex : prev));
        }
      });
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    onScroll();

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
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

          {/* Centered Layered Stack Stage */}
          <div className={s.stackedStage}>
            {/* Card 1: Scattered enquiries */}
            <article
              ref={card0Ref}
              id="friction-card-0"
              role="tabpanel"
              aria-labelledby="friction-tab-0"
              className={getCardClass(0)}
              onClick={() => setActiveIndex(0)}
            >
              {/* Dedicated Panel Header */}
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

              {/* Panel Body: Two-column editorial storytelling */}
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
            </article>

            {/* Card 2: Missed follow-ups */}
            <article
              ref={card1Ref}
              id="friction-card-1"
              role="tabpanel"
              aria-labelledby="friction-tab-1"
              className={getCardClass(1)}
              onClick={() => setActiveIndex(1)}
            >
              {/* Dedicated Panel Header */}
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

              {/* Panel Body: Two-column editorial storytelling */}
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
            </article>

            {/* Card 3: Unclear ownership */}
            <article
              ref={card2Ref}
              id="friction-card-2"
              role="tabpanel"
              aria-labelledby="friction-tab-2"
              className={getCardClass(2)}
              onClick={() => setActiveIndex(2)}
            >
              {/* Dedicated Panel Header */}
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

              {/* Panel Body: Two-column editorial storytelling */}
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
            </article>
          </div>
        </div>
      </div>
    </section>
  );
}
const stages = [
  {
    name: 'Capture',
    title: 'A new conversation starts here.',
    detail: 'Alex’s enquiry arrives with the brief, budget and timing in one record.',
    status: 'Alex Morgan · Website enquiry',
  },
  {
    name: 'Qualify',
    title: 'Find the fit behind the form.',
    detail: 'A £7,500 budget and a 30-day timeline match the qualification criteria.',
    status: 'Intent score 91 · High priority',
  },
  {
    name: 'Assign',
    title: 'The right person takes it from here.',
    detail: 'Jamie Lee owns the opportunity, with the full project context close at hand.',
    status: 'Assigned to Jamie Lee',
  },
  {
    name: 'Follow up',
    title: 'Keep the conversation moving.',
    detail: 'A discovery follow-up is prepared for review. Your team decides what to send.',
    status: 'Discovery follow-up · Draft ready',
  },
  {
    name: 'Track',
    title: 'A clear view of what comes next.',
    detail: 'See the next action and deal stage together, from first reply to proposal.',
    status: 'In conversation · Next step recorded',
  },
];
function useSequence(
  ref: RefObject<HTMLDivElement | null>,
  paused: boolean,
  count: number,
  duration = 6000,
) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.dataset.running = 'false';
    if (paused) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    const sync = () => {
      clearInterval(timer);
      el.dataset.running = String(visible && !document.hidden && !motion.matches);
      if (visible && !document.hidden && !motion.matches)
        timer = setInterval(() => setStep((v) => (v + 1) % count), duration);
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        sync();
      },
      { threshold: 0.2 },
    );
    observer.observe(el);
    motion.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      clearInterval(timer);
      observer.disconnect();
      motion.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [ref, paused, count, duration]);
  return step;
}
function Journey() {
  const [tick, setTick] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const stage = tick % 5;
  const source = Math.floor(tick / 5);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let visible = false;
    const sync = () => {
      el.dataset.running = String(visible && !document.hidden);
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        sync();
      },
      { threshold: 0.15 },
    );
    observer.observe(el);
    document.addEventListener('visibilitychange', sync);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);
  return (
    <section className={`${s.section} ${s.journeySection}`} id="how-it-works">
      <div className={s.container}>
        <Heading
          label="ONE LEAD. EVERY NEXT STEP."
          title="One connected journey. From enquiry to customer."
          center
        />
        <div ref={box} className={s.journey} data-running="false">
          <div className={s.network}>
            <div className={s.sourceNodes}>
              {[
                [Globe, 'Website form'],
                [Mail, 'Email enquiry'],
                [Users, 'Referral'],
              ].map(([Icon, text], i) => {
                const I = Icon as typeof Globe;
                return (
                  <div key={String(text)} data-active={source === i}>
                    <I size={18} />
                    <span>{String(text)}</span>
                    <span className={s.sourceProgress}>
                      {source === i ? `${stage + 1} / 5` : ''}
                    </span>
                  </div>
                );
              })}
            </div>
            <svg viewBox="0 0 500 240" className={s.networkPaths} aria-hidden="true">
              {[
                'M0 35 C180 35 160 120 360 120',
                'M0 120 H360',
                'M0 205 C180 205 160 120 360 120',
              ].map((d, i) => (
                <path key={d} d={d} data-active={source === i} />
              ))}
              <path
                key={`trace-${tick}`}
                className={s.routeTrace}
                pathLength={100}
                d={
                  [
                    'M0 35 C180 35 160 120 360 120',
                    'M0 120 H360',
                    'M0 205 C180 205 160 120 360 120',
                  ][source]
                }
              />
              <circle
                key={tick}
                r="5"
                className={s.routeSignal}
                onAnimationEnd={() => setTick((value) => (value + 1) % 15)}
                style={
                  {
                    offsetPath: `path('${['M0 35 C180 35 160 120 360 120', 'M0 120 H360', 'M0 205 C180 205 160 120 360 120'][source]}')`,
                    animationDuration: '2.4s',
                  } as CSSProperties
                }
              />
            </svg>
            <div className={s.destination} key={tick}>
              <small className={s.destinationEyebrow}>ONE CONNECTED WORKSPACE</small>
              <Mark />
              <strong>growora</strong>
              <span>
                {stage === 0
                  ? [
                      'Alex Morgan · Website enquiry',
                      'Alex Morgan · Email enquiry',
                      'Alex Morgan · Referral',
                    ][source]
                  : stages[stage].status}
              </span>
              <div className={s.journeyMilestones} aria-hidden="true">
                {stages.map((item, i) => (
                  <i key={item.name} data-complete={i <= stage} />
                ))}
              </div>
            </div>
          </div>
          <div
            className={s.stageTabs}
            role="tablist"
            aria-label="Lead journey"
            onKeyDown={tabKeyboard}
          >
            {stages.map((x, i) => (
              <button
                key={x.name}
                id={`stage-${i}`}
                role="tab"
                aria-selected={stage === i}
                aria-controls="journey-panel"
                tabIndex={stage === i ? 0 : -1}
                onClick={() => {
                  setTick(source * 5 + i);
                }}
              >
                <span>0{i + 1}</span>
                {x.name}
                <ArrowRight size={15} />
              </button>
            ))}
          </div>
          <div
            className={s.journeyDetail}
            id="journey-panel"
            role="tabpanel"
            aria-labelledby={`stage-${stage}`}
          >
            <div key={stage}>
              <h3>{stages[stage].title}</h3>
              <p>{stages[stage].detail}</p>
            </div>
            <span className={s.journeyStepCount}>
              0{stage + 1}
              <span>/ 05</span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
const boardLeads = [
  {
    company: 'Northline Studio',
    name: 'Alex Morgan',
    value: '£7,500',
    owner: 'JL',
    stage: 0,
    source: 'Website',
  },
  {
    company: 'Oak & Beam',
    name: 'Noah Ellis',
    value: '£3,500',
    owner: 'SC',
    stage: 0,
    source: 'Referral',
  },
  {
    company: 'Fieldwork Property',
    name: 'Olivia Reed',
    value: '£5,000',
    owner: 'JL',
    stage: 1,
    source: 'Website',
  },
  {
    company: 'Forma Consulting',
    name: 'Leo Parker',
    value: '£4,500',
    owner: 'SC',
    stage: 2,
    source: 'Referral',
  },
  {
    company: 'Goodkind Agency',
    name: 'Freya Scott',
    value: '£6,000',
    owner: 'JL',
    stage: 2,
    source: 'Website',
  },
];
function useScrollScene() {
  const scene = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = scene.current;
    if (!el) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let nearby = false;
    const draw = () => {
      frame = 0;
      const top = el.getBoundingClientRect().top;
      const progress = reduced.matches
        ? 1
        : Math.max(0, Math.min(1, (window.innerHeight * 0.9 - top) / (window.innerHeight * 0.85)));
      const eased = progress * progress * (3 - 2 * progress);
      el.style.setProperty('--workspace-scale', String(0.86 + 0.14 * eased));
      el.style.setProperty('--workspace-angle', `${14 * (1 - eased)}deg`);
      el.style.setProperty('--workspace-rise', `${70 * (1 - eased)}px`);
    };
    const schedule = () => {
      if (nearby && !frame) frame = requestAnimationFrame(draw);
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        nearby = entry.isIntersecting;
        schedule();
      },
      { rootMargin: '200px' },
    );
    observer.observe(el);
    draw();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    reduced.addEventListener('change', draw);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      reduced.removeEventListener('change', draw);
    };
  }, []);
  return scene;
}
function Workspace() {
  const scene = useScrollScene();
  const [stage, setStage] = useState(0);
  const [filter, setFilter] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const lead = selected === null ? null : boardLeads[selected];
  return (
    <section className={`${s.section} ${s.container}`} id="platform">
      <Heading
        label="A WORKSPACE THAT MOVES WITH YOU"
        title="Your entire pipeline. Finally in one place."
        copy="The brief, the people, the next conversation. Give your team a shared view of every opportunity."
      />
      <div ref={scene} className={s.workspaceScene}>
        <div className={s.workspaceFrame}>
          <div className={s.workspaceChrome} aria-hidden="true">
            <span>
              <i />
              <i />
              <i />
            </span>
            <span>growora / your workspace</span>
            <span>
              <Mark />
            </span>
          </div>
          <div className={s.workspace}>
            <aside className={s.workspaceSide}>
              <div>
                <Mark />
                <strong>growora</strong>
              </div>
              <small>NORTHLINE WORKSPACE</small>
              {[
                [LayoutDashboard, 'Overview', '/app'],
                [Inbox, 'Opportunities', '/app/pipeline'],
                [Users, 'Contacts', '/app/leads'],
                [GitBranch, 'Workflows', '/app/automations'],
                [BarChart3, 'Reports', '/app/analytics'],
              ].map(([Icon, label, href], i) => {
                const I = Icon as typeof Globe;
                return (
                  <Link href={String(href)} data-active={i === 1} key={String(label)}>
                    <I size={15} />
                    {String(label)}
                  </Link>
                );
              })}
              <span className={s.sideFoot}>
                <Avatar /> Jamie Lee <ChevronDown size={12} />
              </span>
            </aside>
            <div className={s.workspaceMain}>
              <div className={s.workspaceToolbar}>
                <span>
                  Workspace <span>/</span> Opportunities
                </span>
                <DemoLabel>Workspace overview</DemoLabel>
              </div>
              <div className={s.boardHeading}>
                <h3>
                  Sales pipeline <small>{filter ? 3 : 5} opportunities</small>
                </h3>
                <Link className={s.smallButton} href="/app/leads">
                  <Plus size={14} /> Open workspace
                </Link>
              </div>
              <div className={s.boardFilters}>
                <span>
                  <LayoutDashboard size={14} /> Board view
                </span>
                <button
                  className={s.smallButton}
                  aria-pressed={filter}
                  onClick={() => setFilter(!filter)}
                >
                  <SlidersHorizontal size={13} />
                  {filter ? 'Jamie’s leads' : 'All owners'}
                  <ChevronDown size={12} />
                </button>
                <span className={s.boardHint}>Select a lead to see the details</span>
              </div>
              <div className={s.fullBoard}>
                {['Qualified', 'In conversation', 'Proposal'].map((name, i) => (
                  <div className={s.lane} key={name}>
                    <h4>
                      <i />
                      {name}
                      <small>
                        {
                          boardLeads.filter(
                            (l, j) =>
                              (j === 0 ? stage : l.stage) === i && (!filter || l.owner === 'JL'),
                          ).length
                        }
                      </small>
                    </h4>
                    {boardLeads.map(
                      (l, j) =>
                        (j === 0 ? stage : l.stage) === i &&
                        (!filter || l.owner === 'JL') && (
                          <button
                            className={s.leadButton}
                            key={l.company}
                            onClick={() => setSelected(j)}
                          >
                            <MiniLead
                              name={l.name}
                              company={l.company}
                              value={l.value}
                              priority={j === 0}
                              owner={l.owner}
                            />
                          </button>
                        ),
                    )}
                  </div>
                ))}
              </div>
              <div className={s.boardStatus}>
                <CircleCheck size={14} />
                <span>
                  Northline Studio ·{' '}
                  {
                    [
                      'Ready for discovery',
                      'Discovery conversation planned',
                      'Scope ready to prepare',
                    ][stage]
                  }
                </span>
                <button className={s.smallButton} onClick={() => setStage((stage + 1) % 3)}>
                  {stage === 2 ? 'Reset lead' : 'Move lead'} <ArrowRight size={14} />
                </button>
              </div>
            </div>
            {lead && (
              <Dialog
                open={lead !== null}
                onClose={() => setSelected(null)}
                title="Selected lead details"
              >
                <div className={s.detailSheet}>
                  <span className={s.companyIcon}>{lead.company[0]}</span>
                  <h3>{lead.company}</h3>
                  <p>{lead.name}</p>
                  <dl>
                    <div>
                      <dt>Value</dt>
                      <dd>{lead.value}</dd>
                    </div>
                    <div>
                      <dt>Source</dt>
                      <dd>{lead.source}</dd>
                    </div>
                    <div>
                      <dt>Owner</dt>
                      <dd>{lead.owner === 'JL' ? 'Jamie Lee' : 'Sam Carter'}</dd>
                    </div>
                    <div>
                      <dt>Next step</dt>
                      <dd>
                        {selected === 0
                          ? ['Arrange discovery', 'Discuss the brief', 'Prepare proposal'][stage]
                          : 'Review project requirements'}
                      </dd>
                    </div>
                  </dl>
                  <Link className={s.primary} href="/app/leads">
                    Explore lead workspace <ArrowUpRight size={15} />
                  </Link>
                </div>
              </Dialog>
            )}
          </div>
        </div>
      </div>
      <div className={s.underNote}>
        <span>Move a lead to see its next stage.</span>
        <Link href="/app/pipeline">
          Explore the pipeline <ArrowUpRight size={14} />
        </Link>
      </div>
    </section>
  );
}
function Capture() {
  const [captured, setCaptured] = useState(false);
  return (
    <section className={`${s.section} ${s.captureEditorial}`} id="lead-capture">
      <div className={`${s.container} ${s.captureLayout}`}>
        <div className={s.captureStatement}>
          <Label>01 / CAPTURE THE CONTEXT</Label>
          <h2>
            <span>New leads,</span>
            <span className={s.captureAside}>
              wherever they
              <br />
              come from.
            </span>
          </h2>
          <div className={s.captureSources}>
            <span>Website.</span>
            <span>Inbox.</span>
            <span>Introduction.</span>
          </div>
          <p className={s.bodyCopy}>
            Different ways in. One clear starting point. Bring the details together, so the first
            conversation starts a step ahead.
          </p>
          <dl className={s.capturePrinciples}>
            <div>
              <dt>
                <span>01</span>The brief
              </dt>
              <dd>Know what they have in mind.</dd>
            </div>
            <div>
              <dt>
                <span>02</span>The context
              </dt>
              <dd>Source, budget and timing. Together.</dd>
            </div>
            <div>
              <dt>
                <span>03</span>The next step
              </dt>
              <dd>A clear record, ready for your team.</dd>
            </div>
          </dl>
          <Link className={s.textLink} href="/app/forms">
            Explore capture forms <ArrowUpRight size={16} />
          </Link>
        </div>
        <div
          className={s.captureDimension}
          data-captured={captured}
          onPointerMove={(event) => {
            if (
              event.pointerType !== 'mouse' ||
              window.matchMedia('(prefers-reduced-motion: reduce)').matches
            )
              return;
            const rect = event.currentTarget.getBoundingClientRect();
            event.currentTarget.style.setProperty(
              '--capture-x',
              `${((event.clientY - rect.top) / rect.height - 0.5) * -5}deg`,
            );
            event.currentTarget.style.setProperty(
              '--capture-y',
              `${((event.clientX - rect.left) / rect.width - 0.5) * 7}deg`,
            );
          }}
          onPointerLeave={(event) => {
            event.currentTarget.style.setProperty('--capture-x', '0deg');
            event.currentTarget.style.setProperty('--capture-y', '0deg');
          }}
        >
          <div className={s.captureDepth}>
            <div className={s.captureBackplate}>
              <Mark />
              <span>
                EVERY DETAIL.
                <br />A BETTER BEGINNING.
              </span>
              <small>growora / capture</small>
            </div>
            <div className={s.capturePaper}>
              <div className={s.capturePaperBar}>
                <Globe size={15} />
                <span>yourwebsite.com</span>
                <span>↗</span>
              </div>
              <div className={s.capturePaperBody}>
                <small>LET’S START A CONVERSATION</small>
                <h3>
                  A little about
                  <br />
                  your next project.
                </h3>
                <dl>
                  <div>
                    <dt>Your name</dt>
                    <dd>Alex Morgan</dd>
                  </div>
                  <div>
                    <dt>The brief</dt>
                    <dd>A new website for Northline Studio.</dd>
                  </div>
                  <div>
                    <dt>Project budget</dt>
                    <dd>£5,000 – £10,000</dd>
                  </div>
                </dl>
                <button className={s.primary} onClick={() => setCaptured((v) => !v)}>
                  {captured ? 'Reset form' : 'See it become a lead'}
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
            <div className={s.captureRecord} aria-live="polite">
              <span className={s.captureRecordIcon}>
                {captured ? <CircleCheck size={21} /> : <Inbox size={21} />}
              </span>
              <div>
                <small>{captured ? 'CONTEXT CAPTURED' : 'ONE CONNECTED RECORD'}</small>
                <strong>Northline Studio</strong>
                <span>
                  {captured
                    ? 'Alex Morgan · Website · Ready for your team'
                    : 'Brief, budget and source. All in one place.'}
                </span>
              </div>
              <Avatar name="AM" />
            </div>
          </div>
          <p className={s.capturePreviewNote}>Every detail, ready for the next step.</p>
        </div>
      </div>
    </section>
  );
}
function moveDepth(event: PointerEvent<HTMLElement>) {
  if (
    event.pointerType !== 'mouse' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
    return;
  const element = event.currentTarget;
  const bounds = element.getBoundingClientRect();
  element.style.setProperty(
    '--depth-x',
    `${((event.clientY - bounds.top) / bounds.height - 0.5) * -7}deg`,
  );
  element.style.setProperty(
    '--depth-y',
    `${((event.clientX - bounds.left) / bounds.width - 0.5) * 9}deg`,
  );
}
function resetDepth(event: PointerEvent<HTMLElement>) {
  event.currentTarget.style.removeProperty('--depth-x');
  event.currentTarget.style.removeProperty('--depth-y');
}
const depthEvents = { onPointerMove: moveDepth, onPointerLeave: resetDepth };

function Qualification() {
  const [tab, setTab] = useState(0);
  return (
    <section className={`${s.section} ${s.container} ${s.split}`}>
      <div className={`${s.qualificationPanel} ${s.qualificationDepth}`} {...depthEvents}>
        <div className={s.panelBar}>
          <span>
            <Users size={15} /> Lead details
          </span>
          <MoreHorizontal size={18} />
        </div>
        <div className={s.profile}>
          <span className={s.largeAvatar}>AM</span>
          <div>
            <h3>Alex Morgan</h3>
            <p>
              Northline Studio <span>·</span> Website redesign
            </p>
          </div>
          <span className={s.priority}>High priority</span>
        </div>
        <div
          className={s.tabs}
          role="tablist"
          aria-label="Lead information"
          onKeyDown={tabKeyboard}
        >
          {['Overview', 'Activity', 'Next action'].map((t, i) => (
            <button
              key={t}
              role="tab"
              id={`lead-tab-${i}`}
              aria-selected={tab === i}
              aria-controls="lead-panel"
              tabIndex={tab === i ? 0 : -1}
              onClick={() => setTab(i)}
            >
              {t}
            </button>
          ))}
        </div>
        <div
          className={s.qualificationContent}
          id="lead-panel"
          role="tabpanel"
          aria-labelledby={`lead-tab-${tab}`}
        >
          <div key={tab} className={s.tabContent}>
            {tab === 0 ? (
              <>
                <dl className={s.facts}>
                  {[
                    ['Source', 'Website form'],
                    ['Budget', '£5,000–£10,000'],
                    ['Timeline', 'Within 30 days'],
                    ['Owner', 'Jamie Lee'],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
                <div className={s.fitScore}>
                  <div>
                    <Sparkles size={16} /> Qualification score{' '}
                    <strong>
                      91 <small>/ 100</small>
                    </strong>
                  </div>
                  <div className={s.scoreTrack}>
                    <i />
                  </div>
                  <p>Service, budget and timing match the qualification criteria.</p>
                </div>
              </>
            ) : tab === 1 ? (
              <div className={s.activityList}>
                {[
                  ['09:41', 'Website enquiry received'],
                  ['09:42', 'Project fit reviewed · score 91'],
                  ['09:43', 'Assigned to Jamie Lee'],
                ].map(([time, txt]) => (
                  <div key={time}>
                    <CircleCheck size={16} />
                    <span>{txt}</span>
                    <small>{time}</small>
                  </div>
                ))}
              </div>
            ) : (
              <div className={s.nextAction}>
                <CalendarDays size={26} />
                <h3>Arrange a discovery conversation.</h3>
                <p>
                  Confirm the launch date, discuss the brief, and agree the next step with Alex.
                </p>
                <span>
                  <Avatar /> Jamie Lee · Suggested for today
                </span>
              </div>
            )}
          </div>
        </div>
        <div className={s.panelFoot}>
          <DemoLabel>Lead qualification</DemoLabel>
          <Check size={14} /> Context retained
        </div>
      </div>
      <div>
        <Label>02 / FIND THE RIGHT FIT</Label>
        <h2>Know which leads need attention first.</h2>
        <p className={s.bodyCopy}>
          Look beyond a name and an email address. Understand the project, spot the fit, and give
          every conversation the attention it deserves.
        </p>
        <p className={s.bodyCopy}>
          Clear qualification helps your team choose a useful next step. The final decision stays
          with you.
        </p>
        <Link className={s.textLink} href="/app/leads">
          Get to know your leads <ArrowUpRight size={16} />
        </Link>
      </div>
    </section>
  );
}
const workflows = [
  {
    trigger: 'New lead received',
    steps: ['Capture the enquiry', 'Assign Jamie as owner', 'Prepare a welcome reply'],
    copy: 'Start the relationship with a named owner and a relevant first response.',
  },
  {
    trigger: 'Lead qualified',
    steps: [
      'Check qualification criteria',
      'Create a discovery task',
      'Prepare a meeting invitation',
    ],
    copy: 'Turn a strong fit into a clear action for the person handling the conversation.',
  },
  {
    trigger: 'No response received',
    steps: ['Wait two working days', 'Check for a reply', 'Suggest a gentle follow-up'],
    copy: 'Give a quiet conversation another chance, with a thoughtful follow-up for review.',
  },
];
function Automation() {
  const [trigger, setTrigger] = useState(0);
  const sequenceRef = useRef<HTMLDivElement>(null);
  const phase = useSequence(sequenceRef, false, 3, 2200);
  return (
    <section className={`${s.section} ${s.automationSection}`}>
      <div className={s.container}>
        <Heading
          label="03 / KEEP THE MOMENTUM"
          title="The right follow-up, without the busywork."
          copy="Keep every conversation moving with a thoughtful next step, a clear owner, and a timely follow-up."
        />
        <div className={`${s.automationLayout} ${s.automationDepth}`} ref={sequenceRef}>
          <div
            className={s.triggerList}
            role="tablist"
            aria-label="Automation trigger"
            onKeyDown={tabKeyboard}
          >
            {workflows.map((w, i) => (
              <button
                key={w.trigger}
                {...depthEvents}
                role="tab"
                id={`trigger-${i}`}
                aria-selected={trigger === i}
                aria-controls="workflow-panel"
                tabIndex={trigger === i ? 0 : -1}
                onClick={() => {
                  setTrigger(i);
                }}
              >
                <span className={s.iconTile}>
                  {i === 0 ? <Inbox /> : i === 1 ? <CircleCheck /> : <Clock3 />}
                </span>
                <span>
                  <small>WHEN</small>
                  {w.trigger}
                </span>
                <ArrowRight size={17} />
              </button>
            ))}
          </div>
          <div
            className={`${s.workflowPanel} ${s.followupDepth}`}
            {...depthEvents}
            id="workflow-panel"
            role="tabpanel"
            aria-labelledby={`trigger-${trigger}`}
          >
            <div className={s.panelBar}>
              <span>
                <GitBranch size={16} /> Every next step, connected
              </span>
            </div>
            <div className={s.workflowSteps}>
              {workflows[trigger].steps.map((step, i) => (
                <div
                  key={step}
                  className={s.workflowNode}
                  data-active={phase === i}
                  {...depthEvents}
                >
                  <span>{i + 1}</span>
                  <div>
                    <small>{['TRIGGER', 'ACTION', 'NEXT STEP'][i]}</small>
                    <strong>{step}</strong>
                  </div>
                  {i < 2 && <i className={s.workflowConnector} />}
                </div>
              ))}
            </div>
            <div className={s.workflowResult}>
              <p>{workflows[trigger].copy}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function ConnectedSystemCard() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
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
    <div
      ref={ref}
      className={s.connectedCard}
      data-running="false"
      onPointerMove={(event) => {
        if (
          event.pointerType !== 'mouse' ||
          window.matchMedia('(prefers-reduced-motion: reduce)').matches
        )
          return;
        const rect = event.currentTarget.getBoundingClientRect();
        event.currentTarget.style.setProperty(
          '--card-x',
          `${((event.clientY - rect.top) / rect.height - 0.5) * -8}deg`,
        );
        event.currentTarget.style.setProperty(
          '--card-y',
          `${((event.clientX - rect.left) / rect.width - 0.5) * 10}deg`,
        );
      }}
      onPointerLeave={(event) => {
        event.currentTarget.style.setProperty('--card-x', '0deg');
        event.currentTarget.style.setProperty('--card-y', '0deg');
      }}
    >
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
function Intelligence() {
  const [draft, setDraft] = useState(false);
  return (
    <section className={`${s.section} ${s.container}`}>
      <div className={s.intelligence}>
        <div className={s.fluidWrap}>
          <div className={s.reasoningCard}>
            <div className={s.reasoningTop}>
              <Sparkles size={20} />
              <span>OPPORTUNITY BRIEF</span>
              <span>01</span>
            </div>
            <div className={s.reasoningProfile}>
              <Avatar name="AM" />
              <div>
                <strong>Alex Morgan</strong>
                <span>Northline Studio · Website enquiry</span>
              </div>
            </div>
            <h3>
              A good fit.
              <br />
              And a clear way forward.
            </h3>
            <div className={s.evidenceGrid}>
              {[
                ['Budget', '£7,500', 'Within your range'],
                ['Timeline', '30 days', 'Ready to get started'],
                ['Intent', 'Website redesign', 'A detailed project brief'],
              ].map(([label, value, note]) => (
                <div key={label}>
                  <small>{label}</small>
                  <strong>{value}</strong>
                  <span>
                    <Check size={12} />
                    {note}
                  </span>
                </div>
              ))}
            </div>
            <div className={s.recommendation}>
              <span className={s.iconTile}>
                <CalendarDays size={19} />
              </span>
              <div>
                <small>SUGGESTED NEXT STEP</small>
                <strong>Book a discovery conversation</strong>
                <span>Jamie Lee · Suggested owner</span>
              </div>
              <ArrowUpRight size={18} />
            </div>
            <div className={s.reasoningFoot}>
              <span className={s.dot} /> Context connected. Ready for your review.
            </div>
          </div>
          <span className={s.fluidLabel}>
            <Sparkles size={13} /> A little perspective changes everything.
          </span>
        </div>
        <div className={s.intelligenceCopy}>
          <Label>THOUGHTFUL ASSISTANCE</Label>
          <h2>A little intelligence behind every next step.</h2>
          <p>Less time piecing things together. More time having the right conversation.</p>
          <div className={s.insight}>
            <div>
              <Sparkles size={16} />
              <span>{draft ? 'SUGGESTED FOLLOW-UP' : 'AN OPPORTUNITY WORTH A CLOSER LOOK'}</span>
            </div>
            <p key={String(draft)}>
              {draft
                ? 'Hi Alex, thanks for sharing the brief for Northline. Shall we find 20 minutes this week to discuss your launch timeline and what the new website needs to do?'
                : 'Alex has a clear brief, an aligned budget and a near-term timeline. A discovery conversation would be a useful next step.'}
            </p>
            <button onClick={() => setDraft(!draft)}>
              {draft ? 'Back to lead insight' : 'Preview a follow-up'}
              <ArrowRight size={15} />
            </button>
          </div>
          <small>Prepared with context. Reviewed by you.</small>
        </div>
      </div>
    </section>
  );
}
function Analytics() {
  const scene = useScrollScene();
  const [period, setPeriod] = useState(0);
  const bars = period
    ? [32, 42, 36, 58, 51, 66, 74, 60, 85, 76, 88, 96]
    : [26, 37, 30, 52, 46, 66, 57, 72, 63, 84, 75, 94];
  return (
    <section className={`${s.section} ${s.container}`}>
      <Heading
        label="04 / SEE THE BIGGER PICTURE"
        title="See what’s working. Find what’s slowing you down."
        copy="Bring the patterns into focus. Understand where enquiries come from and where conversations need a little attention."
      />
      <div ref={scene} className={s.workspaceScene}>
        <div className={s.workspaceFrame}>
          <div className={s.analytics}>
            <div className={s.panelBar}>
              <span>
                <BarChart3 size={16} /> Pipeline overview
              </span>
              <div className={s.period} role="group" aria-label="Analytics period">
                {['This month', 'Last month'].map((x, i) => (
                  <button key={x} aria-pressed={period === i} onClick={() => setPeriod(i)}>
                    {x}
                  </button>
                ))}
              </div>
            </div>
            <div className={s.statGrid}>
              {[
                ['New enquiries', period ? '108' : '124', 'Across all sources'],
                ['Qualified leads', period ? '72' : '86', 'Ready for a conversation'],
                ['Median response', period ? '2.8h' : '2.4h', 'From enquiry to first reply'],
                ['Pipeline value', period ? '£38,000' : '£42,500', 'Open opportunities'],
              ].map(([k, v, sub]) => (
                <div key={k}>
                  <span>{k}</span>
                  <strong>{v}</strong>
                  <small>{sub}</small>
                </div>
              ))}
            </div>
            <div className={s.chartGrid}>
              <div className={s.barChart}>
                <div>
                  <h3>Pipeline activity</h3>
                  <span>
                    <i /> Enquiries <i /> Qualified
                  </span>
                </div>
                <div
                  className={s.bars}
                  role="img"
                  aria-label={
                    period
                      ? 'Last month: 108 enquiries, 72 qualified.'
                      : 'This month: 124 enquiries, 86 qualified.'
                  }
                >
                  {bars.map((v, i) => (
                    <div key={i}>
                      <i style={{ height: `${v}%` }} />
                      <b style={{ height: `${v * 0.66}%` }} />
                    </div>
                  ))}
                </div>
                <div className={s.chartAxis}>
                  <span>Week 1</span>
                  <span>Week 2</span>
                  <span>Week 3</span>
                  <span>Week 4</span>
                </div>
              </div>
              <div className={s.sourceChart}>
                <h3>Where leads begin</h3>
                {[
                  ['Website forms', 52],
                  ['Referrals', 28],
                  ['Direct enquiries', 20],
                ].map(([name, n]) => (
                  <div key={name}>
                    <span>
                      {name}
                      <b>{n}%</b>
                    </span>
                    <div>
                      <i style={{ width: `${n}%` }} />
                    </div>
                  </div>
                ))}
                <div className={s.responseTrend}>
                  <span>Response trend</span>
                  <strong>
                    {period ? '3.1h → 2.8h' : '2.8h → 2.4h'} <ArrowRight size={14} />
                  </strong>
                </div>
              </div>
            </div>
            <div className={s.stageProgress}>
              <span>Stage progression</span>
              {[
                ['Enquiries', period ? 108 : 124],
                ['Qualified', period ? 72 : 86],
                ['In conversation', period ? 39 : 48],
                ['Proposal', period ? 17 : 21],
              ].map(([k, v]) => (
                <div key={k}>
                  <span>{k}</span>
                  <strong>{v}</strong>
                </div>
              ))}
            </div>
            <div className={s.panelFoot}>
              <DemoLabel>Pipeline activity</DemoLabel>
              <Link href="/app/analytics">
                Explore reports <ArrowUpRight size={14} />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
function Integrations() {
  const map = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [active, setActive] = useState(0);
  useEffect(() => {
    const el = map.current;
    if (!el) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false;
    const sync = () => {
      el.dataset.running = String(visible && !paused && !document.hidden && !reduced.matches);
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        sync();
      },
      { threshold: 0.2 },
    );
    sync();
    observer.observe(el);
    reduced.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      observer.disconnect();
      reduced.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [paused]);
  const routes = [
    'M90 60 Q250 60 250 200',
    'M410 60 Q250 60 250 200',
    'M48 200 H250',
    'M452 200 H250',
    'M90 340 Q250 340 250 200',
    'M410 340 Q250 340 250 200',
  ];
  return (
    <section className={`${s.section} ${s.softSection}`} id="connections">
      <div className={`${s.container} ${s.split}`}>
        <div>
          <Label>KEEP THE CONTEXT CLOSE</Label>
          <h2>
            Connect the tools.
            <br />
            Keep the context.
          </h2>
          <p className={s.bodyCopy}>
            A connected process starts with the tools your team already uses. Explore how enquiries,
            conversations and next steps could stay in sync.
          </p>
          <Link className={s.textLink} href="/integrations">
            Explore connections <ArrowUpRight size={16} />
          </Link>
          <p className={s.disclosure}>
            Tool connections. Confirm availability before choosing a plan.
          </p>
        </div>
        <div className={s.integrationMap} ref={map}>
          <svg viewBox="0 0 500 400" aria-hidden="true">
            {routes.map((d, i) => (
              <path key={d} d={d} data-active={i === active} />
            ))}
            <circle
              key={active}
              r="5"
              className={s.routeSignal}
              onAnimationEnd={() => setActive((value) => (value + 1) % routes.length)}
              style={
                {
                  offsetPath: `path('${routes[active]}')`,
                } as CSSProperties
              }
            />
          </svg>
          <div className={s.integrationHub}>
            <Mark />
            <strong>growora</strong>{' '}
            <small className={s.hubStatus}>
              {
                [
                  'Reply linked',
                  'Meeting recorded',
                  'Enquiry captured',
                  'Owner updated',
                  'Next step ready',
                  'Event received',
                ][active]
              }
            </small>
          </div>
          {[
            [Mail, 'Email'],
            [CalendarDays, 'Calendar'],
            [FileText, 'Forms'],
            [Users, 'CRM'],
            [GitBranch, 'Workflows'],
            [Globe, 'Webhooks'],
          ].map(([Icon, name], i) => {
            const I = Icon as typeof Globe;
            return (
              <Link
                key={String(name)}
                href="/integrations"
                className={s.integrationNode}
                data-node={i}
                data-active={active === i}
              >
                <I size={21} />
                <span>{String(name)}</span>
              </Link>
            );
          })}
          <button
            className={s.connectionPause}
            aria-pressed={paused}
            onClick={() => setPaused(!paused)}
          >
            {paused ? 'Play signals' : 'Pause signals'}
          </button>
        </div>
      </div>
    </section>
  );
}
function UseCases() {
  return (
    <section className={`${s.section} ${s.container}`} id="solutions">
      <Heading
        label="FOR THE PEOPLE BEHIND THE PIPELINE"
        title="Built for teams that can’t afford to lose a good lead."
        center
      />
      <div className={s.useCases}>
        {[
          {
            title: 'Service businesses',
            copy: 'Turn quote requests into conversations that win work.',
            label: 'QUOTE REQUEST',
            company: 'Oak & Beam',
            detail: 'Kitchen renovation · Ready for a quote',
            icon: FileText,
          },
          {
            title: 'Small sales teams',
            copy: 'Give every opportunity an owner, a next action and a shared place in your pipeline.',
            label: 'YOUR TEAM, ALIGNED',
            company: 'A clear next step.',
            detail: 'Jamie Lee · Discovery call tomorrow',
            icon: Users,
          },
          {
            title: 'Agencies & consultants',
            copy: 'See the scope, budget and timing before the first call. Start with the projects that fit.',
            label: 'PROJECT BRIEF',
            company: 'Northline Studio',
            detail: 'Website redesign · £5,000–£10,000',
            icon: Sparkles,
          },
        ].map((x, i) => (
          <article
            className={s.useCase}
            key={x.title}
            data-reveal
            style={{ '--delay': `${i * 100}ms` } as CSSProperties}
          >
            <div className={s.caseVisual}>
              <x.icon size={22} />
              <small>{x.label}</small>
              <strong>{x.company}</strong>
              <p>{x.detail}</p>
              <div>
                <Avatar name={i === 0 ? 'SC' : 'JL'} />
                <span>
                  {i === 1 ? 'Assigned. Aligned. Moving.' : 'The right context, from the start.'}
                </span>
                <Check size={13} />
              </div>
            </div>
            <h3>{x.title}</h3>
            <p>{x.copy}</p>
            <Link href="/contact">
              Find your flow <ArrowUpRight size={15} />
            </Link>
          </article>
        ))}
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
export function Closing() {
  return (
    <section className={s.closingSection}>
      <div className={s.container}>
        <div className={s.closingWhiteCard}>
          <div className={s.closingGrid}>
            <div className={s.closingCopy}>
              <Label>YOUR NEXT CHAPTER STARTS WITH A CONVERSATION</Label>
              <h2>
                Give every opportunity
                <br />a better chance.
              </h2>
              <p>A little less friction. A little more forward.</p>
              <Actions />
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

function FeatureExplorer() {
  const features = [
    { id: 'capture', label: 'Capture', content: <Capture /> },
    { id: 'qualification', label: 'Qualify', content: <Qualification /> },
    { id: 'automation', label: 'Follow up', content: <Automation /> },
    { id: 'intelligence', label: 'Prioritise', content: <Intelligence /> },
    { id: 'analytics', label: 'Measure', content: <Analytics /> },
  ];
  const [active, setActive] = useState('capture');
  useEffect(() => {
    const sync = () => {
      const id = window.location.hash.slice(1);
      if (['capture', 'qualification', 'automation', 'intelligence', 'analytics'].includes(id)) {
        setActive(id);
        document.getElementById('features')?.scrollIntoView({ block: 'start' });
      }
    };
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  return (
    <section className={s.featureExplorer} id="features" aria-label="Explore product features">
      <div className={s.container}>
        <Heading
          label="A CLOSER LOOK"
          title="The tools behind your next step."
          copy="Choose a feature to see how it works."
        />
        <div
          className={s.featureTabs}
          role="tablist"
          aria-label="Product features"
          onKeyDown={tabKeyboard}
        >
          {features.map((feature) => (
            <button
              key={feature.id}
              id={`feature-tab-${feature.id}`}
              role="tab"
              aria-selected={active === feature.id}
              aria-controls={`feature-panel-${feature.id}`}
              tabIndex={active === feature.id ? 0 : -1}
              onClick={() => {
                setActive(feature.id);
                window.history.replaceState(null, '', `#${feature.id}`);
              }}
            >
              {feature.label}
            </button>
          ))}
        </div>
      </div>
      {features.map((feature) => (
        <div
          key={feature.id}
          id={`feature-panel-${feature.id}`}
          role="tabpanel"
          aria-labelledby={`feature-tab-${feature.id}`}
          hidden={active !== feature.id}
        >
          {active === feature.id && feature.content}
        </div>
      ))}
    </section>
  );
}
