import React from 'react';
import { Link } from 'react-router-dom';
import { PILOT_BANNER, WAITLIST_PATH } from '../constants/accessLock';

/** Site-wide notice while labs stay admin-only. */
export default function PilotBanner(): JSX.Element {
  return (
    <div className="pilot-banner" role="status">
      <span>{PILOT_BANNER}</span>
      <span className="pilot-banner-register">
        register at <Link to={WAITLIST_PATH} className="pilot-banner-link">/waitlist</Link>
      </span>
    </div>
  );
}
