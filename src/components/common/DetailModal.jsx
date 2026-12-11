import { parseRationaleAndTags } from '../../utils/rationaleTags';
import { ModuleList } from './ModuleList';
import { ShowcaseModal } from './ShowcaseModal';
import { sortRoles } from '../../utils/roles';
import { useMemo } from 'react';
import weaponsDpsData from '../../data/weapons_dps.json';
import robotGuideData from '../../data/robot_guide.json';
import { RatingBar } from './RatingBar';
import { ScoreMeter } from './ScoreMeter';
import { getTierForName, getFootnoteText, stripTagsAndAsterisks } from '../../utils/tierLookup';
import { getItemImage, getRoleIcon, getUnitKey } from '../../utils/imageUtils';
import { findWeaponDps, indexWeaponDps } from '../../utils/weaponDpsLookup';

const precomputedWeapons = indexWeaponDps(weaponsDpsData);

function indexUnits(units) {
  return units
    ? units.map((unit) => {
        const cleanName = stripTagsAndAsterisks(unit.name).toLowerCase();
        return {
          ...unit,
          cleanName,
          isUe: cleanName.startsWith('ue '),
        };
      })
    : [];
}

const precomputedRobots = indexUnits(robotGuideData?.robots);
const precomputedTitans = indexUnits(robotGuideData?.titans);

function findMatchingUnit(units, name) {
  if (!name) return null;
  const cleanSelected = stripTagsAndAsterisks(name).toLowerCase();
  const isSelectedUe = cleanSelected.startsWith('ue ');
  const exact = units.find((u) => getUnitKey(u.name) === getUnitKey(name));
  if (exact) return exact;

  return units.find((u) => isSelectedUe === u.isUe && cleanSelected.includes(u.cleanName)) || null;
}

export function DetailModal({ selectedItem, onClose }) {
  const isTierList = selectedItem?.routeId === 'tiers';

  const tier = useMemo(() => {
    if (!selectedItem || !isTierList) return null;
    return getTierForName(selectedItem.name, selectedItem.type);
  }, [selectedItem, isTierList]);

  const dpsInfo = useMemo(() => {
    if (!selectedItem || !['Robot Weapons', 'Titan Weapons', 'Weapons'].includes(selectedItem.type)) return null;
    return findWeaponDps(precomputedWeapons, selectedItem.name, selectedItem.type);
  }, [selectedItem]);

  const unit = useMemo(() => {
    if (!selectedItem) return null;
    if (selectedItem.type === 'Robots') return findMatchingUnit(precomputedRobots, selectedItem.name);
    if (selectedItem.type === 'Titans') return findMatchingUnit(precomputedTitans, selectedItem.name);
    return null;
  }, [selectedItem]);

  const bgImage = useMemo(() => {
    if (!selectedItem) return null;
    return getItemImage(selectedItem.name, selectedItem.type);
  }, [selectedItem]);

  const { mainRationale, tagNotes } = useMemo(() => {
    return parseRationaleAndTags(selectedItem?.data?.description);
  }, [selectedItem?.data?.description]);

  if (!selectedItem) return null;

  const isTitan =
    selectedItem.type === 'Titans' ||
    selectedItem.type === 'Titan Weapons' ||
    Boolean(selectedItem.data?.isTitan);
  const tierKey = tier ? tier.toLowerCase() : null;
  const categoryLabel =
    selectedItem.type === 'Specialization'
      ? selectedItem.data?.isTitan
        ? 'Titan Specialization'
        : 'Robot Specialization'
      : selectedItem.type;

  const isUnit = selectedItem.type === 'Robots' || selectedItem.type === 'Titans';
  const mainRole = unit?.roles?.find((role) => role.type === 'main')?.role || 'Unassigned';
  const mainRoleIcon = mainRole !== 'Unassigned' ? getRoleIcon(mainRole) : null;
  const subroles = unit?.roles ? sortRoles(unit.roles).filter((role) => role.type !== 'main' && role.type !== 'none') : [];

  const header = (
    <>
      <span className={`modal-category-pill ${isTitan ? 'is-titan' : ''}`}>{categoryLabel}</span>
      <div className="modal-title-row">
        <h3 id="modal-title" className="modal-title">
          {selectedItem.name}
        </h3>
        {tierKey && (
          <span
            className={`modal-tier-badge tier-badge-${tierKey}`}
            style={{
              background: `var(--tier-${tierKey}-bg)`,
              color: `var(--tier-${tierKey})`,
              border: `1px solid var(--tier-${tierKey}-border)`,
            }}
          >
            {tier} Tier
          </span>
        )}
      </div>
    </>
  );

  return (
    <ShowcaseModal
      titleId="modal-title"
      onClose={onClose}
      image={bgImage}
      imageAlt={selectedItem.name}
      header={header}
    >
      {/* Rationale & Meta Tag Notes */}
      {(mainRationale || tagNotes.length > 0) && (
        <div>
          <span className={`modal-section-heading ${isTitan ? 'is-titan' : ''}`}>Rationale</span>
          {mainRationale && (
            <div className="modal-surface-card">
              <p style={{ color: 'var(--text-primary)', fontSize: '14.5px', lineHeight: 1.6, margin: 0, whiteSpace: 'pre-line' }}>
                {mainRationale}
              </p>
            </div>
          )}

          {tagNotes.length > 0 && (
            <div style={{ marginTop: '14px' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600, display: 'block', marginBottom: '8px', textTransform: 'uppercase' }}>
                Meta Tag Notes:
              </span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {tagNotes.map((note, idx) => (
                  <div
                    key={idx}
                    className="modal-surface-card"
                    style={{
                      display: 'flex',
                      gap: '10px',
                      padding: '10px 12px',
                      alignItems: 'flex-start',
                    }}
                  >
                    <span style={{ fontSize: '18px', lineHeight: 1, flexShrink: 0 }}>{note.tag}</span>
                    <span style={{ fontSize: '13.5px', color: 'var(--text-primary)', lineHeight: 1.5 }}>
                      {note.text}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Weapon DPS Stats */}
      {dpsInfo && (
        <div>
          <span className={`modal-section-heading ${isTitan ? 'is-titan' : ''}`}>DPS Stats</span>
          <div style={{ marginBottom: '10px' }}>
            <span style={{ fontSize: '10px', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase' }}>
              Stats shown for
            </span>
            <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--cyan)' }}>{dpsInfo.name}</span>
          </div>
          <div className="modal-stat-grid">
            <div className="modal-meta-card">
              <span className="detail-field-caption">BURST DPS</span>
              <span className="detail-stat-value">
                {parseFloat(dpsInfo.burst_dps) ? Math.round(parseFloat(dpsInfo.burst_dps)).toLocaleString() : dpsInfo.burst_dps}
              </span>
            </div>
            <div className="modal-meta-card">
              <span className="detail-field-caption">CYCLE DPS</span>
              <span className="detail-stat-value">
                {parseFloat(dpsInfo.cycle_dps) ? Math.round(parseFloat(dpsInfo.cycle_dps)).toLocaleString() : dpsInfo.cycle_dps}
              </span>
            </div>
            <div className="modal-meta-card">
              <span className="detail-field-caption">RANGE</span>
              <span style={{ fontSize: '14px', fontWeight: 600, color: '#fff' }}>{dpsInfo.range}</span>
            </div>
          </div>
          {dpsInfo.notes && (
            <div className="modal-surface-card" style={{ marginTop: '10px' }}>
              <span className="detail-field-caption" style={{ marginBottom: '4px' }}>DPS CALC NOTES</span>
              <p className="guide-note-text" style={{ margin: 0 }}>{dpsInfo.notes}</p>
            </div>
          )}
        </div>
      )}

      {/* Robots & Titans */}
      {isUnit && unit && (
        <>
          <div className="modal-meta-grid">
            <div className="modal-meta-card">
              <span className="detail-field-label" style={{ marginBottom: 0 }}>Main role</span>
              <span className="role-badge main detail-role-badge">
                {mainRoleIcon && <img src={mainRoleIcon} alt="" className="icon-13" />}
                {mainRole}
              </span>
            </div>

            {!isTierList && (
              <div className="modal-meta-card">
                <span className="detail-field-label" style={{ marginBottom: 0 }}>Value rating</span>
                <RatingBar rating={unit.value_rating} unitType={selectedItem.type === 'Robots' ? 'robot' : 'titan'} />
              </div>
            )}

            <div className="modal-meta-card">
              <span className="detail-field-label" style={{ marginBottom: 0 }}>Class</span>
              <span
                className="role-badge"
                style={{
                  display: 'inline-flex',
                  padding: '2px 8px',
                  background: selectedItem.type === 'Titans' ? 'rgba(59, 130, 246, 0.1)' : 'rgba(6, 182, 212, 0.1)',
                  color: selectedItem.type === 'Titans' ? 'var(--purple)' : 'var(--cyan)',
                  borderColor: selectedItem.type === 'Titans' ? 'rgba(59, 130, 246, 0.2)' : 'rgba(6, 182, 212, 0.2)',
                }}
              >
                {selectedItem.type === 'Titans' ? 'Titan' : 'Robot'}
              </span>
            </div>
          </div>

          {subroles.length > 0 && (
            <div>
              <span className="detail-role-label">Subroles</span>
              <div className="detail-role-list">
                {subroles.map((role) => {
                  const tooltipText = getFootnoteText(role.footnote, robotGuideData?.footnotes);
                  return (
                    <span
                      key={role.role}
                      className={`detail-role-badge role-badge ${role.type}`}
                      title={tooltipText}
                    >
                      {role.role}
                      {role.footnote && <sup className="detail-footnote">{role.footnote}</sup>}
                    </span>
                  );
                })}
              </div>
              {unit.roles.some((r) => r.footnote) && (
                <div className="detail-role-notes">
                  {unit.roles
                    .filter((r) => r.footnote)
                    .map((r) => {
                      const fText = getFootnoteText(r.footnote, robotGuideData?.footnotes);
                      return (
                        <span key={r.role} className="detail-role-note">
                          {r.footnote} {fText.replace(/^\*+/, '').trim()}
                        </span>
                      );
                    })}
                </div>
              )}
            </div>
          )}

          {!isTierList && (
            <div>
              <span className="detail-ratings-label">Attribute ratings</span>
              <div className="modal-surface-card">
                <div className="robot-scores detail-ratings">
                  <ScoreMeter label="Longevity" score={unit.scores.longevity} options={{ min: 0, max: 10 }} />
                  <ScoreMeter label="Lethality" score={unit.scores.lethality} options={{ min: 0, max: 10 }} />
                  <ScoreMeter label="Mobility" score={unit.scores.mobility} options={{ min: 0, max: 10 }} />
                  <ScoreMeter label="Utility" score={unit.scores.utility} options={{ min: 0, max: 10 }} />
                  <ScoreMeter label="Accessibility" score={unit.scores.accessibility} options={{ min: 0, max: 10 }} />
                  <ScoreMeter label="Overall Score" score={unit.scores.overall} options={{ min: 0, max: 50 }} />
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Specializations */}
      {selectedItem.type === 'Specialization' && selectedItem.data?.slots && (
        <div>
          <span className={`modal-section-heading ${isTitan ? 'is-titan' : ''}`}>Recommended Slots</span>
          <div className="stack-12">
            {selectedItem.data.slots.map((slot, slidx) => (
              <div className="spec-slot-box modal-surface-card" key={slidx} style={{ marginTop: '0px' }}>
                <div className="spec-slot-title" style={{ color: selectedItem.data.isTitan ? 'var(--purple)' : 'var(--cyan)' }}>
                  <img src="/icons/module_old_gold.png" alt="" className="icon-18" />
                  {slot.name}
                </div>
                <ModuleList modules={slot.recommendations || []} />
                <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', lineHeight: 1.5, margin: '4px 0 0 0', whiteSpace: 'pre-line' }}>
                  {slot.content}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </ShowcaseModal>
  );
}
