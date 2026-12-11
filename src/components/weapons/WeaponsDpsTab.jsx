import { WeaponComparison } from './WeaponComparison';
import { PageHero } from '../common/PageHero';
import { useState, useMemo, useEffect, useLayoutEffect, useRef } from 'react';
import weaponsDpsData from '../../data/weapons_dps.json';
import { SearchInput } from '../common/SearchInput';
import { SlidingTabPills } from '../common/SlidingTabPills';
import { ShowcaseModal } from '../common/ShowcaseModal';
import { getWeaponImage } from '../../utils/imageUtils';

// Pre-compute object mapping and lowercased fields
const processedWeaponsData = {};
if (weaponsDpsData) {
  Object.entries(weaponsDpsData).forEach(([weaponClass, weapons]) => {
    processedWeaponsData[weaponClass] = weapons.map((weapon, index) => {
      const burstNum = parseFloat(weapon.burst_dps) || 0;
      const cycleNum = parseFloat(weapon.cycle_dps) || 0;
      return {
        ...weapon,
        id: `${weaponClass}:${index}`,
        weaponClass,
        burstNum,
        cycleNum,
        nameLower: weapon.name ? weapon.name.toLowerCase() : '',
        notesLower: weapon.notes ? weapon.notes.toLowerCase() : ''
      };
    });
  });
}

function getDpsPercentage(value, max) {
  const dps = parseFloat(value);
  return Number.isFinite(dps) && max > 0 ? (dps / max) * 100 : null;
}

function getMeterWidth(percentage) {
  return percentage > 0 ? Math.min(100, Math.max(5, percentage)) : 0;
}

function WeaponModal({ weapon, weaponClass, maxStats, onClose }) {
  if (!weapon) return null;

  const weaponImg = getWeaponImage(weapon.name, weaponClass);
  const burstPercent = getDpsPercentage(weapon.burst_dps, maxStats.maxBurst);
  const cyclePercent = getDpsPercentage(weapon.cycle_dps, maxStats.maxCycle);
  const isTitanClass = weaponClass === 'Alpha Weapons' || weaponClass === 'Beta Weapons';

  const header = (
    <>
      <span className={`modal-category-pill ${isTitanClass ? 'is-titan' : ''}`}>
        {weaponClass.replace(' Weapons', '')} Class
      </span>
      <div className="modal-title-row">
        <h3 id="weapon-modal-title" className="modal-title">
          {weapon.name}
        </h3>
      </div>
    </>
  );

  return (
    <ShowcaseModal
      titleId="weapon-modal-title"
      onClose={onClose}
      image={weaponImg}
      imageAlt={weapon.name}
      header={header}
    >
      {/* Operational Specifications: Range, Unload Time, Reload Time */}
      <div className="modal-stat-grid" style={{ textAlign: 'center' }}>
        <div className="modal-meta-card" style={{ alignItems: 'center' }}>
          <span className="weapon-stat-label">Range</span>
          <span className="weapon-stat-value">{weapon.range || '—'}</span>
        </div>
        <div className="modal-meta-card" style={{ alignItems: 'center' }}>
          <span className="weapon-stat-label">Unload</span>
          <span className="weapon-stat-value">{weapon.unload || '—'}</span>
        </div>
        <div className="modal-meta-card" style={{ alignItems: 'center' }}>
          <span className="weapon-stat-label">Reload</span>
          <span className="weapon-stat-value">{weapon.reload || '—'}</span>
        </div>
      </div>

      {/* DPS Bars Scaled against highest in Weight Class */}
      <div className="modal-surface-card" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <span className={`modal-section-heading ${isTitanClass ? 'is-titan' : ''}`} style={{ marginBottom: 0 }}>
          Damage Output
        </span>

        {/* Burst DPS */}
        <div>
          <div className="weapon-meter-heading">
            <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--cyan)', display: 'flex', alignItems: 'center', gap: '6px' }}>
              Burst DPS
            </span>
            <span style={{ fontSize: '15px', fontWeight: 800, color: 'var(--cyan)' }}>
              {weapon.burstNum > 0 ? Math.round(weapon.burstNum).toLocaleString() : weapon.burst_dps}
            </span>
          </div>
          <div className="weapon-meter-track">
            <div
              style={{
                height: '100%',
                width: `${getMeterWidth(burstPercent)}%`,
                background: 'linear-gradient(90deg, #0891b2, var(--cyan))',
                borderRadius: '4px',
                transition: 'width 0.4s ease',
              }}
            />
          </div>
          {burstPercent !== null && (
            <span className="weapon-meter-caption">
              {Math.round(burstPercent)}% of class max ({Math.round(maxStats.maxBurst).toLocaleString()})
            </span>
          )}
        </div>

        {/* Cycle DPS */}
        <div>
          <div className="weapon-meter-heading">
            <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--purple)', display: 'flex', alignItems: 'center', gap: '6px' }}>
              Cycle DPS
            </span>
            <span style={{ fontSize: '15px', fontWeight: 800, color: 'var(--purple)' }}>
              {weapon.cycleNum > 0 ? Math.round(weapon.cycleNum).toLocaleString() : weapon.cycle_dps}
            </span>
          </div>
          <div className="weapon-meter-track">
            <div
              style={{
                height: '100%',
                width: `${getMeterWidth(cyclePercent)}%`,
                background: 'linear-gradient(90deg, #7c3aed, var(--purple))',
                borderRadius: '4px',
                transition: 'width 0.4s ease',
              }}
            />
          </div>
          {cyclePercent !== null && (
            <span className="weapon-meter-caption">
              {Math.round(cyclePercent)}% of class max ({Math.round(maxStats.maxCycle).toLocaleString()})
            </span>
          )}
        </div>
      </div>

      {/* Notes / Special Features */}
      {weapon.notes && (
        <div className="modal-surface-card">
          <span className={`modal-section-heading ${isTitanClass ? 'is-titan' : ''}`}>
            Notes &amp; Special Features
          </span>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0, whiteSpace: 'pre-line' }}>
            {weapon.notes}
          </p>
        </div>
      )}
    </ShowcaseModal>
  );
}

export function WeaponsDpsTab() {
  const entranceRef = useRef(null);
  const [selectedWeaponClass, setSelectedWeaponClass] = useState('Heavy Weapons');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('burst_dps');
  const [selectedWeapon, setSelectedWeapon] = useState(null);

  useLayoutEffect(() => {
    const root = entranceRef.current;
    if (typeof root?.animate !== 'function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // Match App's route scroll reset before selecting the initial viewport,
    // including cached navigation from a page that was scrolled down.
    window.scrollTo(0, 0);

    // Set up before the first paint so content cannot flash at full opacity
    // and then reset to the start of its entrance on a later frame.
    // Off-screen cards never animate, and the full list stays untransformed.
    const visibleElements = [...root.querySelectorAll(
      '.page-hero, .weapons-tab-container > .tab-pills, .weapons-tab-container > .search-container, .weapon-comparison, .weapon-card'
    )].filter(element => {
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < window.innerHeight
        && rect.right > 0 && rect.left < window.innerWidth;
    });

    const animations = visibleElements.map(element => element.animate([
      { opacity: 0, transform: 'translateY(8px)' },
      { opacity: 1, transform: 'none' },
    ], {
      duration: 300,
      easing: 'ease-out',
      // No forwards fill or will-change: release the effects after entering.
      fill: 'none',
    }));

    return () => {
      animations.forEach(animation => animation.cancel());
    };
  }, []);

  useEffect(() => {
    const handler = setTimeout(() => {
      setSearchQuery(searchInput);
    }, 250);
    return () => {
      clearTimeout(handler);
    };
  }, [searchInput]);

  // Max DPS values for the current weight class to scale relative visual bars
  const maxStats = useMemo(() => {
    let maxBurst = 0;
    let maxCycle = 0;
    const list = processedWeaponsData[selectedWeaponClass] || [];
    list.forEach(w => {
      if (w.burstNum > maxBurst) maxBurst = w.burstNum;
      if (w.cycleNum > maxCycle) maxCycle = w.cycleNum;
    });
    return { maxBurst, maxCycle };
  }, [selectedWeaponClass]);

  // Filter and sort weapons
  const filteredWeapons = useMemo(() => {
    if (!processedWeaponsData[selectedWeaponClass]) return [];
    const query = searchQuery.toLowerCase();
    
    let list = processedWeaponsData[selectedWeaponClass].filter(weapon =>
      weapon.nameLower.includes(query) ||
      weapon.notesLower.includes(query)
    );

    list = [...list].sort((a, b) => {
      if (sortBy === 'cycle_dps') {
        return b.cycleNum - a.cycleNum;
      }
      return b.burstNum - a.burstNum;
    });

    return list;
  }, [selectedWeaponClass, searchQuery, sortBy]);

  return (
    <div className="text-left" ref={entranceRef}>
      <PageHero title="Weapon DPS">
        Compare weapon damage, range, and reload stats.
      </PageHero>

      <div className="weapons-tab-container">
        {/* Weapon Class Pills */}
        <SlidingTabPills
          tabs={[
            { label: 'Heavy', value: 'Heavy Weapons' },
            { label: 'Medium', value: 'Medium Weapons' },
            { label: 'Light', value: 'Light Weapons' },
            { label: 'Alpha', value: 'Alpha Weapons' },
            { label: 'Beta', value: 'Beta Weapons' }
          ]}
          activeTab={selectedWeaponClass}
          onChange={(val) => { setSelectedWeaponClass(val); setSearchInput(''); setSearchQuery(''); }}
        />

        {/* Filter controls row */}
        <div className="search-container" style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ flex: 1, minWidth: '240px' }}>
            <SearchInput
              placeholder={`Search ${selectedWeaponClass.toLowerCase()}...`}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>

          <div className="weapon-sort-control" role="group" aria-label="Sort weapons by">
            <span className="weapon-sort-label">Sort weapons by</span>
            <SlidingTabPills activeTab={sortBy} onChange={setSortBy} tabs={[
              { label: 'Burst DPS', value: 'burst_dps' }, { label: 'Cycle DPS', value: 'cycle_dps' }
            ]} />
          </div>
        </div>

        <WeaponComparison weapons={Object.values(processedWeaponsData).flat()} />

        {/* Weapon Image Cards Grid */}
        <div
          className="dashboard-grid"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
            gap: '14px',
            marginTop: '20px',
          }}
        >
          {filteredWeapons.map(weapon => {
            const weaponImg = getWeaponImage(weapon.name, selectedWeaponClass);

            return (
              <div
                className="glass-panel glass-panel-hover weapon-card"
                key={weapon.id}
                onClick={() => setSelectedWeapon(weapon)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedWeapon(weapon);
                  }
                }}
                tabIndex={0}
                role="button"
                aria-label={`View DPS details for ${weapon.name}`}
                style={{
                  position: 'relative',
                  height: '230px',
                  borderRadius: '12px',
                  overflow: 'hidden',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  padding: '14px',
                  border: '1px solid var(--border-light)',
                  background: 'linear-gradient(180deg, rgba(15, 23, 42, 0.6) 0%, rgba(10, 14, 23, 0.95) 100%)',
                }}
              >
                {/* Background Artwork */}
                {weaponImg ? (
                  <img
                    src={weaponImg}
                    alt={weapon.name}
                    loading="lazy"
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      height: '100%',
                      objectFit: 'contain',
                      objectPosition: 'center 30%',
                      zIndex: 0,
                      transition: 'transform 0.3s ease',
                      padding: '14px',
                      boxSizing: 'border-box'
                    }}
                    className="weapon-card-bg-img"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                ) : null}

                {/* Scrim Overlay */}
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background: 'linear-gradient(180deg, rgba(10, 14, 23, 0.8) 0%, rgba(10, 14, 23, 0.25) 50%, rgba(10, 14, 23, 0.92) 100%)',
                    zIndex: 1,
                    pointerEvents: 'none',
                  }}
                />

                {/* Top Overlay: Name */}
                <div
                  style={{
                    position: 'relative',
                    zIndex: 2,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: '8px',
                  }}
                >
                  <div style={{ minWidth: 0, width: '100%' }}>
                    <h4
                      style={{
                        margin: 0,
                        fontSize: '16px',
                        fontWeight: 700,
                        color: '#fff',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        textShadow: '0 2px 4px rgba(0,0,0,0.8)',
                      }}
                      title={weapon.name}
                    >
                      {weapon.name}
                    </h4>
                  </div>
                </div>

                {/* Bottom Overlay: Burst & Cycle DPS + Range, Unload, Reload */}
                <div
                  style={{
                    position: 'relative',
                    zIndex: 2,
                    background: 'rgba(10, 14, 23, 0.92)',
                    padding: '8px 10px',
                    borderRadius: '8px',
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                  }}
                >
                  <div className="row-between">
                    <div>
                      <span className="weapon-card-dps-label">BURST</span>
                      <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--cyan)' }}>
                        {weapon.burstNum > 0 ? Math.round(weapon.burstNum).toLocaleString() : weapon.burst_dps}
                      </span>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <span className="weapon-card-dps-label">CYCLE</span>
                      <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--purple)' }}>
                        {weapon.cycleNum > 0 ? Math.round(weapon.cycleNum).toLocaleString() : weapon.cycle_dps}
                      </span>
                    </div>
                  </div>

                  {/* Operational stats row at bottom */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(3, 1fr)',
                      gap: '4px',
                      paddingTop: '6px',
                      borderTop: '1px solid rgba(255, 255, 255, 0.08)',
                      textAlign: 'center',
                    }}
                  >
                    <div>
                      <span className="weapon-card-stat-label">RANGE</span>
                      <span className="weapon-card-stat-value">{weapon.range || '—'}</span>
                    </div>
                    <div>
                      <span className="weapon-card-stat-label">UNLOAD</span>
                      <span className="weapon-card-stat-value">{weapon.unload || '—'}</span>
                    </div>
                    <div>
                      <span className="weapon-card-stat-label">RELOAD</span>
                      <span className="weapon-card-stat-value">{weapon.reload || '—'}</span>
                    </div>
                  </div>
                </div>

                {/* Screen-reader description for testing and search accessibility */}
                <div className="sr-only">
                  {weapon.notes}
                </div>
              </div>
            );
          })}
        </div>

        {/* Modal for selected weapon */}
        {selectedWeapon && (
          <WeaponModal
            weapon={selectedWeapon}
            weaponClass={selectedWeaponClass}
            maxStats={maxStats}
            onClose={() => setSelectedWeapon(null)}
          />
        )}
      </div>
    </div>
  );
}
