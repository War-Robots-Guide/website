import { render, screen, fireEvent, act, within } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { WeaponsDpsTab } from './WeaponsDpsTab';

vi.mock('../../data/weapons_dps.json', () => ({
  default: {
    'Heavy Weapons': [
      {
        name: 'Heavy Puncher',
        burst_dps: 50000.0,
        cycle_dps: 20000.0,
        range: '500m',
        unload: '5s',
        reload: '5s',
        notes: 'High burst damage'
      },
      {
        name: 'Heavy Smuta',
        burst_dps: 45000.0,
        cycle_dps: 25000.0,
        range: '600m',
        unload: '12s',
        reload: '6s',
        notes: 'Homing bullets'
      },
      {
        name: 'Heavy Devastator',
        burst_dps: 60000.0,
        cycle_dps: 15000.0,
        range: '200m',
        unload: '4s',
        reload: '10s',
        notes: 'Sonic weapon'
      }
    ],
    'Medium Weapons': [
      {
        name: 'Medium Mace',
        burst_dps: 30000.0,
        cycle_dps: 15000.0,
        range: '500m',
        notes: 'Blast shotgun'
      }
    ],
    'Light Weapons': [
      { name: 'Light Leader', burst_dps: 1000, cycle_dps: 1000 },
      { name: 'Light Weakling', burst_dps: 20, cycle_dps: 0 },
      { name: 'Light Unknown', burst_dps: 'N/A', cycle_dps: '-' },
    ],
    'Alpha Weapons': [
      {
        name: 'Veyron',
        burst_dps: 90000.0,
        cycle_dps: 45000.0,
        range: '500m',
        unload: '10s',
        reload: '5s',
        notes: 'Sonic machine gun'
      }
    ],
    'Beta Weapons': []
  }
}));

describe('WeaponsDpsTab', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders initial state correctly with Heavy Weapons image cards', () => {
    render(<WeaponsDpsTab />);

    expect(screen.getByText('Weapon DPS')).toBeInTheDocument();

    // Check if Heavy Weapons is active
    const heavyPill = screen.getByText('Heavy');
    expect(heavyPill).toHaveClass('active');

    // Check if Heavy Puncher is rendered
    expect(screen.getByText('Heavy Puncher')).toBeInTheDocument();
    expect(screen.getByText('High burst damage')).toBeInTheDocument();
  });

  it('changes weapon class when a tab pill is clicked', () => {
    render(<WeaponsDpsTab />);

    expect(screen.getByText('Heavy Puncher')).toBeInTheDocument();

    const mediumPill = screen.getByText('Medium');
    fireEvent.click(mediumPill);

    expect(mediumPill).toHaveClass('active');
    expect(screen.queryByText('Heavy Puncher')).not.toBeInTheDocument();
    expect(screen.getByText('Medium Mace')).toBeInTheDocument();
  });

  it('filters weapons using the search input with debounce', async () => {
    render(<WeaponsDpsTab />);

    const searchInput = screen.getByPlaceholderText('Search heavy weapons...');

    expect(screen.getByText('Heavy Puncher')).toBeInTheDocument();
    expect(screen.getByText('Heavy Smuta')).toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: 'Smuta' } });

    expect(screen.getByText('Heavy Puncher')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(250);
    });

    expect(screen.getByText('Heavy Smuta')).toBeInTheDocument();
    expect(screen.queryByText('Heavy Puncher')).not.toBeInTheDocument();
  });

  it('sorts weapons by Burst DPS by default and allows sorting by Cycle DPS', () => {
    render(<WeaponsDpsTab />);

    // By default sorted by Burst DPS: Heavy Devastator (60k), Heavy Puncher (50k), Heavy Smuta (45k)
    const headings = screen.getAllByRole('heading', { level: 4 }).map(h => h.textContent);
    expect(headings).toEqual(['Heavy Devastator', 'Heavy Puncher', 'Heavy Smuta']);

    // Switch sort to Cycle DPS
    fireEvent.click(screen.getByRole('button', { name: 'Cycle DPS', exact: true }));
    expect(screen.getByRole('button', { name: 'Cycle DPS', exact: true })).toHaveAttribute('aria-pressed', 'true');

    // Sorted by Cycle DPS: Heavy Smuta (25k), Heavy Puncher (20k), Heavy Devastator (15k)
    const cycleHeadings = screen.getAllByRole('heading', { level: 4 }).map(h => h.textContent);
    expect(cycleHeadings).toEqual(['Heavy Smuta', 'Heavy Puncher', 'Heavy Devastator']);

    fireEvent.click(screen.getByRole('button', { name: 'Burst DPS', exact: true }));
    expect(screen.getByRole('button', { name: 'Burst DPS', exact: true })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByRole('heading', { level: 4 }).map(h => h.textContent)).toEqual(headings);
  });

  it('opens weapon detail modal with relative DPS bar when clicked', () => {
    render(<WeaponsDpsTab />);

    const card = screen.getByRole('button', { name: 'View DPS details for Heavy Puncher' });
    fireEvent.click(card);

    // Modal opens showing title, range, unload, reload, notes
    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByText('High burst damage')).toBeInTheDocument();
    expect(within(dialog).getByText('500m')).toBeInTheDocument();
    expect(within(dialog).getByText('Range')).toBeInTheDocument();
    expect(within(dialog).getByText('Unload')).toBeInTheDocument();
    expect(within(dialog).getByText('Reload')).toBeInTheDocument();
    expect(within(dialog).getAllByText(/of class max/i)).toHaveLength(2);

    // Close modal
    const closeBtn = screen.getByLabelText('Close modal');
    fireEvent.click(closeBtn);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('labels low and zero DPS with their actual share of the class maximum', () => {
    render(<WeaponsDpsTab />);
    fireEvent.click(screen.getByRole('button', { name: 'Light', exact: true }));
    fireEvent.click(screen.getByRole('button', { name: 'View DPS details for Light Weakling' }));

    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByText('2% of class max (1,000)')).toBeInTheDocument();
    expect(dialog.getByText('0% of class max (1,000)')).toBeInTheDocument();
    fireEvent.click(dialog.getByRole('button', { name: 'Close modal' }));

    fireEvent.click(screen.getByRole('button', { name: 'View DPS details for Light Unknown' }));
    expect(within(screen.getByRole('dialog')).queryByText(/of class max/i)).not.toBeInTheDocument();
  });

  it('renders weapon details in ShowcaseModal split layout when artwork exists and single-column when missing', () => {
    render(<WeaponsDpsTab />);
    fireEvent.click(screen.getByRole('button', { name: 'Alpha', exact: true }));
    fireEvent.click(screen.getByRole('button', { name: 'View DPS details for Veyron' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog.querySelector('.showcase-modal')).toHaveClass('showcase-modal--split');
    expect(dialog.querySelector('.showcase-media img')).toHaveAttribute('src', '/images/items/Veyron.webp');
    fireEvent.click(screen.getByRole('button', { name: 'Close modal' }));

    fireEvent.click(screen.getByRole('button', { name: 'Light', exact: true }));
    fireEvent.click(screen.getByRole('button', { name: 'View DPS details for Light Unknown' }));
    const unknownDialog = screen.getByRole('dialog');
    expect(unknownDialog.querySelector('.showcase-modal')).toHaveClass('showcase-modal--single');
    expect(unknownDialog.querySelector('.showcase-media')).not.toBeInTheDocument();
  });
});
