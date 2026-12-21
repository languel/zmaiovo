import { useState } from 'react';
import { CLAIMS, PROPOSALS, type Mode, type Person, type Proposal } from '../app/social/cast';
import type { SocialVillage, TravelerMove } from '../app/social/simulation';

const approaches: Record<Mode, string> = {
  reason: 'Reason', bargain: 'Bargain', hope: 'Hope', omen: 'Omen', fable: 'Fable', rumor: 'Rumor',
};

export function SocialActions({ target, village, disabled, onMove }: {
  target: Person; village: SocialVillage; disabled: boolean; onMove: (move: TravelerMove) => void;
}) {
  const [proposal, setProposal] = useState<Proposal>();
  const [mode, setMode] = useState<Mode>('reason');
  const claims = village.knownClaims.filter(claim => !village.hasHeard(target, claim));
  const plans = (Object.keys(PROPOSALS) as Proposal[]).filter(plan => !village.publicPlans[plan].enacted);
  return <fieldset disabled={disabled} className="z-social" aria-label="Village conversation">
    {proposal && plans.includes(proposal) ? <>
      <select aria-label="Approach" value={mode} onChange={e => setMode(e.target.value as Mode)}>
        {Object.entries(approaches).map(([id, name]) => <option value={id} key={id}>{name}</option>)}
      </select>
      <button type="button" onClick={() => { onMove({ type: 'appeal', target, proposal, mode }); setProposal(undefined); }}>{PROPOSALS[proposal]}</button>
      <button type="button" onClick={() => setProposal(undefined)}>Cancel</button>
    </> : <>
      <button type="button" onClick={() => onMove({ type: 'ask', target })}>Ask what they need</button>
      {claims.map(claim => <button type="button" key={claim} onClick={() => onMove({ type: 'relay', target, claim })}>Share {CLAIMS[claim].title}</button>)}
      {plans.length > 0 && <select aria-label="Make a case" value="" onChange={e => setProposal(e.target.value as Proposal)}>
        <option disabled value="">Make a case…</option>
        {plans.map(plan => <option key={plan} value={plan}>{PROPOSALS[plan]}</option>)}
      </select>}
    </>}
  </fieldset>;
}
