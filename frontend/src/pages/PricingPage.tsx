import React from 'react';
import PricingSection from '../components/PricingSection';

export default function PricingPage(): JSX.Element {
  return (
    <div className="app-page pricing-page">
      <div className="pricing-page-gate" aria-live="polite">
        <h1 className="track-coming-soon">Coming soon</h1>
      </div>
      <div className="pricing-page-blocked" aria-hidden="true">
        <PricingSection />
      </div>
    </div>
  );
}
