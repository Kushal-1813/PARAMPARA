import React from 'react';

const MIN_MEMBERS = 2;
const MAX_MEMBERS = 4;

/**
 * Reusable dynamic input for mandatory 2–4 team member names.
 */
export function TeamMembersInput({ value = ['', ''], onChange, idPrefix = 'team-member' }) {
  const members = Array.isArray(value) && value.length >= MIN_MEMBERS ? value : ['', ''];

  const updateAt = (index, text) => {
    const next = [...members];
    next[index] = text;
    onChange(next);
  };

  const addSlot = () => {
    if (members.length >= MAX_MEMBERS) return;
    onChange([...members, '']);
  };

  const removeSlot = (index) => {
    if (members.length <= MIN_MEMBERS) return;
    onChange(members.filter((_, idx) => idx !== index));
  };

  const filledCount = members.map((m) => m.trim()).filter(Boolean).length;

  return (
    <div className="form-group">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <label className="form-label" htmlFor={`${idPrefix}-0`}>
          Team Members * (min 2, max 4)
        </label>
        <span style={{ fontSize: 12, color: filledCount >= MIN_MEMBERS ? 'var(--brand-primary)' : 'var(--danger)', fontWeight: 600 }}>
          {filledCount} / {MAX_MEMBERS} added
        </span>
      </div>

      <div className="form-stack" style={{ gap: 8 }}>
        {members.map((name, idx) => (
          <div key={idx} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input
              id={`${idPrefix}-${idx}`}
              className="input"
              placeholder={
                idx < MIN_MEMBERS
                  ? `Team Member ${idx + 1} full name (required)`
                  : `Team Member ${idx + 1} full name`
              }
              value={name}
              onChange={(e) => updateAt(idx, e.target.value)}
              required={idx < MIN_MEMBERS}
            />
            {members.length > MIN_MEMBERS && (
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => removeSlot(idx)}
                style={{ flexShrink: 0 }}
              >
                Remove
              </button>
            )}
          </div>
        ))}
      </div>

      {members.length < MAX_MEMBERS && (
        <div style={{ marginTop: 4 }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={addSlot}>
            + Add Team Member
          </button>
        </div>
      )}
    </div>
  );
}
