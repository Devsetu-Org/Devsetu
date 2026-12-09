import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  LAB_TOUR_STEPS,
  hasCompletedLabTour,
  markLabTourCompleted,
  type LabTourStepId,
} from '../constants/labTour';

const PAD = 8;
const CARD_W = 320;
const START_DELAY_MS = 700;

type Rect = { top: number; left: number; width: number; height: number };

function targetRect(id: LabTourStepId): Rect | null {
  const el = document.querySelector(`[data-lab-tour="${id}"]`);
  if (!(el instanceof HTMLElement)) return null;
  if (el.offsetParent === null && getComputedStyle(el).position !== 'fixed') return null;
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return null;
  return {
    top: r.top - PAD,
    left: r.left - PAD,
    width: r.width + PAD * 2,
    height: r.height + PAD * 2,
  };
}

function visibleStepIds(): LabTourStepId[] {
  return LAB_TOUR_STEPS.map((s) => s.id).filter((id) => targetRect(id) != null);
}

export interface LabFirstTourProps {
  /** When false (narrow / desktop-only notice), do not start the tour. */
  enabled?: boolean;
  /** Expand panels / switch tabs so the step target is on screen. */
  onActivateStep?: (stepId: LabTourStepId) => void;
}

export default function LabFirstTour({
  enabled = true,
  onActivateStep,
}: LabFirstTourProps): JSX.Element | null {
  const [open, setOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [ids, setIds] = useState<LabTourStepId[]>([]);
  const [hole, setHole] = useState<Rect | null>(null);
  const activateRef = useRef(onActivateStep);
  activateRef.current = onActivateStep;
  const startedRef = useRef(false);

  const finish = useCallback(() => {
    markLabTourCompleted();
    setOpen(false);
  }, []);

  useEffect(() => {
    if (!enabled || hasCompletedLabTour() || startedRef.current) return undefined;
    const t = window.setTimeout(() => {
      startedRef.current = true;
      activateRef.current?.(LAB_TOUR_STEPS[0].id);
      // Let layout settle after expand/switch.
      window.requestAnimationFrame(() => {
        const nextIds = visibleStepIds();
        if (nextIds.length === 0) {
          markLabTourCompleted();
          return;
        }
        setIds(nextIds);
        setStepIndex(0);
        setOpen(true);
      });
    }, START_DELAY_MS);
    return () => window.clearTimeout(t);
  }, [enabled]);

  const stepId = ids[stepIndex] ?? null;
  const stepDef = useMemo(
    () => (stepId ? LAB_TOUR_STEPS.find((s) => s.id === stepId) ?? null : null),
    [stepId],
  );

  useEffect(() => {
    if (!open || !stepId) return;
    activateRef.current?.(stepId);
  }, [open, stepId]);

  const measure = useCallback(() => {
    if (!stepId) {
      setHole(null);
      return;
    }
    setHole(targetRect(stepId));
  }, [stepId]);

  useLayoutEffect(() => {
    if (!open) return undefined;
    measure();
    const onResize = (): void => measure();
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onResize, true);
    const id = window.setInterval(measure, 250);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onResize, true);
      window.clearInterval(id);
    };
  }, [open, measure]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault();
        finish();
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault();
        if (stepIndex >= ids.length - 1) finish();
        else setStepIndex((i) => i + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setStepIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, stepIndex, ids.length, finish]);

  if (!open || !stepDef || !stepId) return null;

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const holeBox = hole ?? { top: vh / 2 - 40, left: vw / 2 - 40, width: 80, height: 80 };

  let cardTop = holeBox.top + holeBox.height + 14;
  let cardLeft = Math.min(Math.max(12, holeBox.left), vw - CARD_W - 12);
  if (cardTop + 180 > vh - 12) {
    cardTop = Math.max(12, holeBox.top - 180);
  }

  const isLast = stepIndex >= ids.length - 1;

  return createPortal(
    <div className="lab-tour" role="dialog" aria-modal="true" aria-labelledby="lab-tour-title">
      <div className="lab-tour-backdrop" onClick={finish} />
      <div
        className="lab-tour-hole"
        style={{
          top: holeBox.top,
          left: holeBox.left,
          width: holeBox.width,
          height: holeBox.height,
        }}
        aria-hidden
      />
      <div
        className="lab-tour-card"
        style={{ top: cardTop, left: cardLeft, width: CARD_W }}
        role="document"
      >
        <p className="lab-tour-kicker">
          Lab tour · {stepIndex + 1} / {ids.length}
        </p>
        <h2 id="lab-tour-title" className="lab-tour-title">
          {stepDef.title}
        </h2>
        <p className="lab-tour-body">{stepDef.body}</p>
        <div className="lab-tour-actions">
          <button type="button" className="lab-tour-skip" onClick={finish}>
            Skip
          </button>
          <div className="lab-tour-nav">
            <button
              type="button"
              className="lab-tour-back"
              disabled={stepIndex === 0}
              onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
            >
              Back
            </button>
            <button
              type="button"
              className="lab-tour-next"
              onClick={() => {
                if (isLast) finish();
                else setStepIndex((i) => i + 1);
              }}
            >
              {isLast ? 'Got it' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
