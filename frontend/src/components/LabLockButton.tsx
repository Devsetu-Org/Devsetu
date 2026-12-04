import React from 'react';
import { LABS_ADMIN_ONLY_MSG } from '../constants/accessLock';
import { IconLock } from './ChromeIcons';

/** Shown in place of opening a lab while the pilot is admin-only. */
export default function LabLockButton(): JSX.Element {
  return (
    <span className="play-lab-lock-btn" title={LABS_ADMIN_ONLY_MSG} aria-label="Locked">
      <IconLock size={13} />
      Locked
    </span>
  );
}
