'use client';

import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { ReactNode, Ref } from 'react';
import { sections } from './identity';

const bookingRequest = 'Show me next week’s bookings.';
const campaignRequest = 'Send reminders to customers due for maintenance.';
const bookingTitle = 'Bookings';
const bookingWeek = 'Week of Nov 23';
const campaignTitle = 'Maintenance campaign';
const demoHeadingId = `${sections.example}-heading`;
const reducedMotionQuery = '(prefers-reduced-motion: reduce)';
const stages = {
  bookingMessage: 0,
  calendar: 1,
  campaignMessage: 2,
  collapsingCalendar: 3,
  campaign: 4,
  complete: 5,
  preview: 6,
};
type PinPhase = 'idle' | 'pressing' | 'flying' | 'settled';
const characterDelay = 29;
const componentReadingTime = 1200;
const pinFlightDuration = 540;
const calendarCollapseDuration = 500;

const calendarDays = [
  { day: 'Mon', date: 23, time: '9:00 AM', job: 'Boiler service' },
  { day: 'Tue', date: 24, time: '11:00 AM', job: 'Heat pump repair' },
  { day: 'Wed', date: 25, time: '10:30 AM', job: 'Annual inspection' },
  { day: 'Thu', date: 26, time: '1:00 PM', job: 'System tune-up' },
  { day: 'Fri', date: 27, time: '9:30 AM', job: 'Boiler service' },
];

function BookingsCard({
  children,
  compact = false,
  ref,
}: {
  children?: ReactNode;
  compact?: boolean;
  ref?: Ref<HTMLDivElement>;
}) {
  return (
    <div
      ref={ref}
      className={`max-w-full rounded-lg border border-rule bg-paper wrap-anywhere transition-[width] ease-out motion-reduce:transition-none ${compact ? 'w-36 motion-reduce:w-full' : 'w-full'}`}
      style={{ transitionDuration: `${calendarCollapseDuration}ms` }}
    >
      <div className="px-3 py-2">
        <h3 className="text-sm font-semibold">{bookingTitle}</h3>
        <p className="mt-0.5 text-xs text-muted">{bookingWeek}</p>
      </div>
      {children}
    </div>
  );
}

const BookingsCalendar = memo(function BookingsCalendar({
  collapsed = false,
}: {
  collapsed?: boolean;
}) {
  return (
    <div
      className={`grid transition-[grid-template-rows,visibility] ease-out motion-reduce:transition-none ${collapsed ? 'invisible grid-rows-[0fr] motion-reduce:visible motion-reduce:grid-rows-[1fr]' : 'grid-rows-[1fr]'}`}
      style={{ transitionDuration: `${calendarCollapseDuration}ms` }}
    >
      <div className="min-h-0 overflow-hidden">
        {/* Keep the calendar at its expanded width, inside the two card borders. */}
        <ul
          role="list"
          className="grid w-[calc(100cqw-2px)] gap-2 border-t border-rule p-3 wrap-anywhere @max-lg:divide-y @max-lg:divide-rule @lg:grid-cols-5 @lg:p-4"
        >
          {calendarDays.map(({ day, date, time, job }) => (
            <li
              key={date}
              className="grid items-center gap-2 @max-lg:pb-2 @max-lg:last:pb-0 @min-[14rem]:grid-cols-[3.5rem_minmax(0,1fr)] @lg:block"
            >
              <p className="px-1 text-sm font-medium">
                {day} <span className="text-muted">{date}</span>
              </p>
              <div className="grid items-baseline gap-x-1 rounded border-l-2 border-sunflower bg-ink/5 px-2 py-1.5 @min-[14rem]:grid-cols-[3.65rem_minmax(0,1fr)] @lg:mt-2 @lg:block @lg:min-h-24 @lg:px-2.5 @lg:py-2">
                <span className="text-xs text-muted">{time}</span>
                <p className="text-sm leading-snug font-medium @max-lg:text-[0.8125rem]">
                  {job}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
});

function CampaignPlanner() {
  return (
    <div className="@container rounded-lg border border-rule bg-paper wrap-anywhere">
      <div className="border-b border-rule p-4 sm:p-5">
        <h3 className="text-xl font-semibold">{campaignTitle}</h3>
      </div>
      <div className="p-4 text-sm sm:p-5">
        <dl className="grid gap-3 @min-[19rem]:grid-cols-2">
          <div className="@min-[19rem]:col-span-2">
            <dt className="font-medium">Audience</dt>
            <dd className="mt-1 rounded border border-rule px-3 py-2">
              Customers due for maintenance
            </dd>
          </div>
          <div>
            <dt className="font-medium">Channel</dt>
            <dd className="mt-1 flex items-center justify-between gap-3 rounded border border-rule px-3 py-2">
              Email
              <span
                aria-hidden="true"
                className="mr-0.5 size-1.5 shrink-0 -translate-y-px rotate-45 border-r border-b border-current"
              />
            </dd>
          </div>
          <div>
            <dt className="font-medium">Send date</dt>
            <dd className="mt-1 flex items-center justify-between gap-3 rounded border border-rule px-3 py-2">
              <time dateTime="2026-11-24">Nov 24, 2026</time>
              <span
                aria-hidden="true"
                className="size-3 shrink-0 rounded-xs border border-t-3 border-current"
              />
            </dd>
          </div>
        </dl>
        <span className="mt-3 inline-flex min-h-9 items-center rounded bg-ink px-3 font-medium text-paper">
          Save draft
        </span>
      </div>
    </div>
  );
}

function RequestMessage({
  text,
  characters,
}: {
  text: string;
  characters?: number;
}) {
  const written = characters === undefined ? text : text.slice(0, characters);
  return (
    <div className="ml-auto grid w-fit max-w-[92%] rounded-lg border border-rule bg-ink/5 px-4 py-2.5 text-sm wrap-anywhere sm:text-base">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="invisible col-start-1 row-start-1">
        {text}
      </span>
      <span aria-hidden="true" className="col-start-1 row-start-1">
        {written || '▏'}
      </span>
    </div>
  );
}

const threadSpacing = 'space-y-5 px-4 py-5 sm:px-7 sm:py-8';

const WorkspaceDemoSize = memo(function WorkspaceDemoSize() {
  return (
    <div
      aria-hidden="true"
      className="invisible col-start-1 row-start-1 min-w-0 md:pl-44"
    >
      <div className={threadSpacing}>
        <div>
          <RequestMessage text={bookingRequest} />
        </div>
        {/* Allow space for the taller of the expanded and compact layouts. */}
        <div className="grid pt-9">
          <div className="@container col-start-1 row-start-1">
            <BookingsCard>
              <BookingsCalendar />
            </BookingsCard>
          </div>
          <div className="col-start-1 row-start-1 space-y-5">
            <BookingsCard />
            <CampaignPlanner />
          </div>
        </div>
        <div>
          <RequestMessage text={campaignRequest} />
        </div>
      </div>
    </div>
  );
});

/** Plays a scripted conversation and pinning sequence without a live backend. */
export function WorkspaceDemo() {
  const playbackButton = useRef<HTMLButtonElement>(null);
  const conversation = useRef<HTMLOListElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const bookingsCard = useRef<HTMLDivElement>(null);
  const pinnedCard = useRef<HTMLDivElement>(null);
  const flyingCard = useRef<HTMLDivElement>(null);
  const pinOrigin = useRef<DOMRect | null>(null);
  const [step, setStep] = useState(stages.preview);
  const [pinPhase, setPinPhase] = useState<PinPhase>('settled');
  const [characters, setCharacters] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const [motionAllowed, setMotionAllowed] = useState<boolean | null>(null);
  const [inView, setInView] = useState(false);
  const [pinHasFocus, setPinHasFocus] = useState(false);
  const [pinRequested, setPinRequested] = useState(false);

  const pressingPin = pinPhase === 'pressing';
  const showMobileSidebar = pinPhase === 'flying';
  const pinned = showMobileSidebar || pinPhase === 'settled';
  const compactCalendar = step >= stages.collapsingCalendar;
  const showCampaign = step >= stages.campaign;
  const playing = step < stages.complete;
  // Let CSS honor reduced motion before the browser preference is available to React.
  const playbackDisplay =
    motionAllowed === null
      ? 'invisible inline-flex motion-reduce:hidden'
      : motionAllowed
        ? 'inline-flex'
        : 'hidden';

  const statusMessage =
    pinRequested && pinPhase === 'settled' && playing
      ? `${bookingTitle} pinned.`
      : autoPlay
        ? ''
        : playing
          ? 'Demo playing.'
          : step === stages.complete
            ? 'Demo complete.'
            : 'Demo stopped.';
  const shouldAdvance = motionAllowed && (autoPlay ? inView : playing);
  const writing =
    step === stages.bookingMessage
      ? bookingRequest
      : step === stages.campaignMessage
        ? campaignRequest
        : undefined;

  useEffect(() => {
    const motionPreference = window.matchMedia(reducedMotionQuery);
    setMotionAllowed(!motionPreference.matches);

    function updateMotionPreference({ matches }: MediaQueryListEvent) {
      if (matches) {
        // Move focus before hiding the playback control to avoid losing the keyboard position.
        if (document.activeElement === playbackButton.current) {
          conversation.current?.focus();
        }
        setInView(false);
        setStep(stages.preview);
        setPinPhase('settled');
      }
      setMotionAllowed(!matches);
    }

    motionPreference.addEventListener('change', updateMotionPreference);
    return () =>
      motionPreference.removeEventListener('change', updateMotionPreference);
  }, []);

  useEffect(() => {
    const element = frame.current;
    if (!motionAllowed || !autoPlay || !element) return;

    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { rootMargin: '0px 0px -48px 0px' }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [autoPlay, motionAllowed]);

  const pinBookings = useCallback(() => {
    setPinPhase((phase) => (phase === 'idle' ? 'pressing' : phase));
  }, []);

  function requestPin() {
    if (pinPhase !== 'idle') return;
    setPinRequested(true);
    pinBookings();
  }

  const startPlayback = useCallback(() => {
    setCharacters(0);
    setPinRequested(false);
    setPinPhase('idle');
    setStep(stages.bookingMessage);
  }, []);

  function togglePlayback() {
    setAutoPlay(false);
    if (playing) {
      setPinRequested(false);
      setStep(stages.preview);
      setPinPhase('settled');
    } else if (!window.matchMedia(reducedMotionQuery).matches) {
      startPlayback();
    }
  }

  useEffect(() => {
    if (!shouldAdvance || step === stages.complete) return;
    if (step === stages.preview) {
      // Starting playback would remove the Pin button from the document.
      if (pinHasFocus) return;
      const timer = window.setTimeout(startPlayback, 0);
      return () => window.clearTimeout(timer);
    }
    if (step === stages.calendar && pinPhase !== 'settled') {
      if (pinPhase !== 'idle' || pinHasFocus) return;
      const timer = window.setTimeout(pinBookings, componentReadingTime);
      return () => window.clearTimeout(timer);
    }

    const writingInProgress = characters < (writing?.length ?? 0);
    const timer = window.setTimeout(
      () => {
        if (writingInProgress) {
          setCharacters(characters + 1);
        } else {
          setCharacters(0);
          setStep(step + 1);
        }
      },
      writingInProgress
        ? characterDelay
        : step === stages.campaign
          ? componentReadingTime
          : step === stages.collapsingCalendar
            ? calendarCollapseDuration
            : 240
    );
    return () => window.clearTimeout(timer);
  }, [
    characters,
    pinBookings,
    pinHasFocus,
    pinPhase,
    shouldAdvance,
    startPlayback,
    step,
    writing,
  ]);

  useEffect(() => {
    if (pinPhase === 'pressing') {
      const timer = window.setTimeout(() => setPinPhase('flying'), 240);
      return () => window.clearTimeout(timer);
    }
    if (pinPhase === 'flying') {
      const timer = window.setTimeout(
        () => setPinPhase('settled'),
        pinFlightDuration +
          (window.matchMedia('(width < 48rem)').matches ? 650 : 0)
      );
      return () => window.clearTimeout(timer);
    }
  }, [pinPhase]);

  useLayoutEffect(() => {
    if (pinPhase === 'pressing') {
      pinOrigin.current = bookingsCard.current?.getBoundingClientRect() ?? null;
      return;
    }
    if (
      pinPhase !== 'flying' ||
      window.matchMedia(reducedMotionQuery).matches
    ) {
      return;
    }
    const origin = pinOrigin.current;
    const destination = pinnedCard.current;
    const clone = flyingCard.current;
    const bounds = frame.current?.getBoundingClientRect();
    if (!origin || !destination || !clone || !bounds) return;

    const target = destination.getBoundingClientRect();
    const flight = clone.animate(
      [
        {
          opacity: 0.85,
          transform: `translate(${origin.left - bounds.left}px, ${origin.top - bounds.top}px) scale(1.08)`,
        },
        {
          opacity: 1,
          transform: `translate(${target.left - bounds.left}px, ${target.top - bounds.top}px) scale(1)`,
        },
      ],
      {
        duration: pinFlightDuration,
        easing: 'cubic-bezier(0.2, 0.75, 0.25, 1)',
      }
    );
    const reveal = destination.animate(
      [{ opacity: 0 }, { opacity: 0, offset: 0.97 }, { opacity: 1 }],
      pinFlightDuration
    );
    return () => {
      flight.cancel();
      reveal.cancel();
    };
  }, [pinPhase]);

  return (
    <section
      id={sections.example}
      aria-labelledby={demoHeadingId}
      className="bg-ink px-3 py-16 sm:px-10 lg:py-24"
    >
      <h2 id={demoHeadingId} className="sr-only">
        Workspace demo
      </h2>
      <div className="mx-auto mb-3 flex max-w-3xl justify-end">
        <button
          ref={playbackButton}
          type="button"
          onClick={togglePlayback}
          className={`${playbackDisplay} min-h-8 items-center gap-1.5 rounded-full border border-paper-muted px-3 text-sm font-medium text-paper [--focus-ring:var(--color-paper)] transition-colors hover:border-paper`}
        >
          <svg
            aria-hidden="true"
            className="size-4 shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="square"
            strokeLinejoin="miter"
            strokeMiterlimit="10"
          >
            <g transform="translate(0.25 0.25)">
              {playing ? (
                <rect x="2" y="2" width="20" height="20" />
              ) : (
                <>
                  <polyline points="21.034 1.13 21.763 6.927 16.071 5.341" />
                  <path
                    d="M21.763,6.927A11,11,0,1,0,23,12"
                    strokeLinecap="butt"
                  />
                </>
              )}
            </g>
          </svg>
          {playing ? 'Stop' : 'Replay'} <span className="sr-only"> demo</span>
        </button>
      </div>
      <div role="status" className="sr-only">
        {statusMessage}
      </div>
      <div
        ref={frame}
        className="relative mx-auto grid max-w-3xl overflow-hidden rounded-lg sm:rounded-xl border border-dark-rule bg-paper"
      >
        <WorkspaceDemoSize />
        <div
          className={`col-start-1 row-start-1 grid min-w-0 md:motion-safe:transition-[grid-template-columns] md:motion-safe:duration-500 motion-reduce:transition-none ${pinned ? 'md:grid-cols-[11rem_minmax(0,1fr)]' : 'md:grid-cols-[0rem_minmax(0,1fr)]'}`}
        >
          {showMobileSidebar && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-10 bg-ink/25 md:hidden"
            />
          )}
          <aside
            aria-label="Pinned views"
            inert={!pinned}
            className={`absolute inset-y-0 left-0 z-20 w-48 max-w-[80%] overflow-hidden border-r border-rule bg-paper transition-[clip-path,visibility] duration-500 motion-reduce:transition-none md:static md:z-auto md:w-auto md:max-w-none md:bg-ink/5 md:[clip-path:none] md:transition-none ${showMobileSidebar ? 'visible [clip-path:inset(0)]' : 'invisible [clip-path:inset(0_100%_0_0)]'} ${pinned ? 'md:visible' : 'md:invisible'}`}
          >
            <div className="min-w-0 px-4 py-3 md:w-44">
              <div ref={pinnedCard} className="w-36 max-w-full">
                <BookingsCard />
              </div>
            </div>
          </aside>

          <ol
            ref={conversation}
            role="list"
            aria-label="Conversation"
            tabIndex={-1}
            className={`min-w-0 focus-visible:[--focus-ring-offset:-4px] ${threadSpacing}`}
          >
            <li>
              <RequestMessage
                text={bookingRequest}
                characters={
                  step === stages.bookingMessage ? characters : undefined
                }
              />
            </li>
            {step >= stages.calendar && (
              <li className="@container">
                <div className="mb-1 flex justify-start">
                  <button
                    type="button"
                    aria-label={`${pinned ? 'Pinned' : 'Pin'} ${bookingTitle}`}
                    aria-disabled={pinned || pressingPin}
                    tabIndex={pinned || pressingPin ? -1 : undefined}
                    onFocus={() => setPinHasFocus(true)}
                    onBlur={() => setPinHasFocus(false)}
                    onClick={requestPin}
                    className={`min-h-8 rounded px-2 text-xs font-medium transition-[scale,background-color,box-shadow] duration-150 motion-reduce:transition-none ${pressingPin ? 'scale-90 bg-sunflower ring-4 ring-sunflower/35' : pinned ? 'text-muted' : 'underline decoration-muted underline-offset-4 hover:decoration-ink'}`}
                  >
                    {pinned ? 'Pinned' : 'Pin'}
                  </button>
                </div>
                <BookingsCard ref={bookingsCard} compact={compactCalendar}>
                  <BookingsCalendar collapsed={compactCalendar} />
                </BookingsCard>
              </li>
            )}
            {step >= stages.campaignMessage && (
              <li>
                <RequestMessage
                  text={campaignRequest}
                  characters={
                    step === stages.campaignMessage ? characters : undefined
                  }
                />
              </li>
            )}
            {showCampaign && (
              <li>
                <CampaignPlanner />
              </li>
            )}
          </ol>
        </div>
        <div
          ref={flyingCard}
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 z-40 w-36 origin-top-left opacity-0"
        >
          <BookingsCard />
        </div>
      </div>
    </section>
  );
}
