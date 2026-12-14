import React from 'react';
import { PILOT_BANNER } from '../constants/accessLock';

/** Site-wide notice while labs stay admin-only. */
export default function PilotBanner(): JSX.Element {
  return (
    <div className="pilot-banner" role="status">
      <span>{PILOT_BANNER}</span>
    </div>
  );
}
