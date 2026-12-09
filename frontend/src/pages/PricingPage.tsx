import React from 'react';
import PricingSection from '../components/PricingSection';

export default function PricingPage(): JSX.Element {
  return (
    <div className="app-page pricing-page">
      <div className="pricing-page-gate" aria-live="polite">
        <div className="pricing-page-gate-card" role="status">
          <p className="pricing-page-gate-kicker">Post Pilot Board</p>
          <h1 className="pricing-page-gate-title">Launching the Pricing soon</h1>
          <p className="pricing-page-gate-copy">
            We launch after Pilot Board. Plans will stay affordable for individuals — full track
            access without a company budget.
          </p>
        </div>
      </div>
      <div className="pricing-page-blocked" aria-hidden="true">
        <PricingSection />
      </div>
    </div>
  );
}
