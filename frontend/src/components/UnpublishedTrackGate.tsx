import React from 'react';
import { useParams } from 'react-router-dom';
import { isPlayDomainId, isPublishedPlayDomain } from '../constants/playCatalog';

const COMING_SOON = 'Coming soon';

/**
 * Unpublished tracks stay on their own screen. The page shows underneath,
 * and an animated Coming Soon sits on top.
 */
export default function UnpublishedTrackGate({
  domainId,
  children,
}: {
  domainId?: string;
  children: React.ReactElement;
}): React.ReactElement {
  const params = useParams();
  const id = domainId || params.domainId;
  if (!id || !isPlayDomainId(id) || isPublishedPlayDomain(id)) return children;
  return (
    <div className="track-unpublished-route">
      <div className="pricing-page-gate track-unpublished-gate" aria-live="polite">
        <h1 className="track-coming-soon">{COMING_SOON}</h1>
      </div>
      <div className="pricing-page-blocked" aria-hidden="true">
        {children}
      </div>
    </div>
  );
}
