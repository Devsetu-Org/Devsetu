import React from 'react';
import { Link } from 'react-router-dom';
import { ShowspotErmDiagram } from '../components/ShowspotErmDiagram';

/** Standalone deep-link; lab UI prefers the ER Diagram brief tab. */
export default function ShowspotErmPage(): JSX.Element {
  return (
    <div className="erm-page">
      <header className="erm-page-head">
        <div>
          <p className="erm-page-kicker">Databases · ShowSpot</p>
          <h1>Entity–relationship diagram</h1>
          <p className="erm-page-lede">
            Boxes are tables. Lines are foreign keys from the pointing column to the parent primary
            key. Prefer the <strong>ER Diagram</strong> tab inside a Databases lab when one is open.
          </p>
        </div>
        <Link className="erm-page-back" to="/track/software-engineer/databases">
          ← Back to Databases
        </Link>
      </header>
      <ShowspotErmDiagram />
    </div>
  );
}
