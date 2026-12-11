import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { DetailModal } from './DetailModal';

vi.mock('../../data/weapons_dps.json', () => {
  const weapon = (name, burstDps) => ({
    name,
    burst_dps: burstDps,
    cycle_dps: 500,
    range: '300m',
    unload: '2s',
    reload: '5s',
    notes: 'Test notes'
  });
  return {
    default: {
      'Alpha Weapons': [weapon('UE Grom (25m)', 5000), weapon('Vendicatoire', 6000)],
      'Medium Weapons': [
        weapon('UE Pulsar', 2000),
        weapon('Pulsar', 1500),
        weapon('Cryo (Frozen)', 1200),
        weapon('Cryo', 1000),
        weapon('Cryo (No Freeze)', 800),
        weapon('IaraghiM', 7000)
      ]
    }
  };
});

vi.mock('../../data/robot_guide.json', () => ({
  default: {
    robots: [
      {
        name: 'Destrier',
        value_rating: 3,
        roles: [{ type: 'main', role: 'Support' }, { type: 'beacon', role: 'Beacon Runner' }],
        scores: {
          longevity: 2,
          lethality: 3,
          mobility: 4,
          utility: 1,
          accessibility: 5,
          overall: 3
        }
      }
    ],
    titans: [
      {
        name: 'Arthur',
        value_rating: 2,
        roles: [{ type: 'main', role: 'Tank' }, { type: 'brawler', role: 'Brawler' }],
        scores: {
          longevity: 4,
          lethality: 3,
          mobility: 1,
          utility: 2,
          accessibility: 5,
          overall: 3
        }
      }
    ]
  }
}));

describe('DetailModal Component', () => {
  const mockOnClose = vi.fn();

  beforeEach(() => {
    mockOnClose.mockClear();
  });

  it('returns null when selectedItem is falsy', () => {
    const { container } = render(<DetailModal selectedItem={null} onClose={mockOnClose} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders a Weapon type with correct information', () => {
    const selectedItem = {
      type: 'Robot Weapons',
      name: 'Cryo',
      data: {
        description: 'Freezes enemies.'
      }
    };

    render(<DetailModal selectedItem={selectedItem} onClose={mockOnClose} />);

    expect(screen.getAllByText('Cryo').length).toBeGreaterThan(0);
    expect(screen.getByText('Robot Weapons')).toBeInTheDocument();
    expect(screen.getByText('Freezes enemies.')).toBeInTheDocument();

    // DPS info
    expect(screen.getByText('1,000')).toBeInTheDocument(); // BURST DPS
    expect(screen.getByText('500')).toBeInTheDocument(); // CYCLE DPS
    expect(screen.getByText('300m')).toBeInTheDocument(); // RANGE
    expect(screen.getByText('Test notes')).toBeInTheDocument(); // NOTES
  });

  it.each([
    ['Robot Weapons', 'Pulsar', '1,500'],
    ['Robot Weapons', 'Ultimate Pulsar', '2,000'],
    ['Robot Weapons', 'Cryo (No Freeze)', '800'],
    ['Robot Weapons', '👁️Iaraghi M', '7,000'],
    ['Titan Weapons', 'UE Grom', '5,000'],
    ['Titan Weapons', '‼️Vendicatore*', '6,000']
  ])('shows the matching DPS for %s card %s', (type, name, burstDps) => {
    render(<DetailModal selectedItem={{ type, name, data: {} }} onClose={mockOnClose} />);

    expect(screen.getByText('BURST DPS').nextElementSibling).toHaveTextContent(burstDps);
  });

  it.each([
    ['Titan Weapons', 'Grom'],
    ['Robot Weapons', 'UE Cryo'],
    ['Robot Weapons', 'Iaraghi'],
    ['Robot Weapons', 'Cryo (Charged)'],
    ['Titan Weapons', 'Pulsar']
  ])('omits DPS for %s card %s without a matching record', (type, name) => {
    render(<DetailModal selectedItem={{ type, name, data: { description: 'Tier rationale.' } }} onClose={mockOnClose} />);

    expect(screen.getByText('Tier rationale.')).toBeInTheDocument();
    expect(screen.queryByText('BURST DPS')).not.toBeInTheDocument();
  });

  it('renders a Robot type with correct information', () => {
    const selectedItem = {
      type: 'Robots',
      name: 'Destrier',
      data: {
        description: 'Starter robot.'
      }
    };

    render(<DetailModal selectedItem={selectedItem} onClose={mockOnClose} />);

    expect(screen.getByText('Destrier')).toBeInTheDocument();
    expect(screen.getByText('Robots')).toBeInTheDocument();
    expect(screen.getByText('Starter robot.')).toBeInTheDocument();

    // Role
    expect(screen.getByText('Beacon Runner')).toBeInTheDocument();
    // Verify some score labels are present
    expect(screen.getByText('Longevity')).toBeInTheDocument();
    expect(screen.getByText('Lethality')).toBeInTheDocument();
  });

  it('renders a Titan type with correct information', () => {
    const selectedItem = {
      type: 'Titans',
      name: 'Arthur',
      data: {
        description: 'A slow titan.'
      }
    };

    render(<DetailModal selectedItem={selectedItem} onClose={mockOnClose} />);

    expect(screen.getByText('Arthur')).toBeInTheDocument();
    expect(screen.getByText('Titans')).toBeInTheDocument();
    expect(screen.getByText('A slow titan.')).toBeInTheDocument();

    // Role
    expect(screen.getByText('Brawler')).toBeInTheDocument();
  });

  it('renders a Specialization type with correct information', () => {
    const selectedItem = {
      type: 'Specialization',
      name: 'Speedster',
      data: {
        description: 'Run fast.',
        isTitan: false,
        slots: [
          { name: 'Slot 1', content: 'Speed Boost' },
          { name: 'Slot 2', content: 'Jump Module' }
        ]
      }
    };

    render(<DetailModal selectedItem={selectedItem} onClose={mockOnClose} />);

    expect(screen.getByText('Speedster')).toBeInTheDocument();
    expect(screen.getByText('Robot Specialization')).toBeInTheDocument();
    expect(screen.getByText('Run fast.')).toBeInTheDocument();

    expect(screen.getByText('Slot 1')).toBeInTheDocument();
    expect(screen.getByText('Speed Boost')).toBeInTheDocument();
    expect(screen.getByText('Slot 2')).toBeInTheDocument();
    expect(screen.getByText('Jump Module')).toBeInTheDocument();
  });

  it('separates main rationale from meta tag notes and renders tag notes as a list', () => {
    const selectedItem = {
      type: 'Robots',
      name: 'Destrier',
      data: {
        description: 'Solid starter robot for early tiers. ⬇️Suffers in modern brawling due to low durability.'
      }
    };
    render(<DetailModal selectedItem={selectedItem} onClose={mockOnClose} />);

    expect(screen.getByText('Solid starter robot for early tiers.')).toBeInTheDocument();
    expect(screen.getByText('Meta Tag Notes:')).toBeInTheDocument();
    expect(screen.getByText('⬇️')).toBeInTheDocument();
    expect(screen.getByText('Suffers in modern brawling due to low durability.')).toBeInTheDocument();
  });

  it('keeps bracketed inline tag references inside the tag note text instead of splitting on them', () => {
    const selectedItem = {
      type: 'Robot Weapons',
      name: 'Iaraghi L',
      data: {
        description:
          'You cannot tank it. 👁️These weapons are so absurdly overpowered that the meta is being bent around their existence. The vast majority of [⬆️] and [⬇️] tags are based on the performance of bots/titans against these weapons.'
      }
    };
    render(<DetailModal selectedItem={selectedItem} onClose={mockOnClose} />);

    expect(screen.getByText('You cannot tank it.')).toBeInTheDocument();
    expect(screen.getByText('👁️')).toBeInTheDocument();
    expect(
      screen.getByText(
        'These weapons are so absurdly overpowered that the meta is being bent around their existence. The vast majority of [⬆️] and [⬇️] tags are based on the performance of bots/titans against these weapons.'
      )
    ).toBeInTheDocument();
  });

  it('calls onClose when close button is clicked', () => {
    const selectedItem = { type: 'Robots', name: 'Destrier', data: { description: 'test' } };
    render(<DetailModal selectedItem={selectedItem} onClose={mockOnClose} />);

    const closeButton = screen.getByRole('button', { name: /close modal/i });
    fireEvent.click(closeButton);
    expect(mockOnClose).toHaveBeenCalledTimes(1);
  });

  it('calls onClose when overlay is clicked', () => {
    const selectedItem = { type: 'Robots', name: 'Destrier', data: { description: 'test' } };
    render(<DetailModal selectedItem={selectedItem} onClose={mockOnClose} />);

    const overlay = screen.getByRole('dialog');
    fireEvent.click(overlay);
    expect(mockOnClose).toHaveBeenCalledTimes(1);
  });

  it('does not call onClose when modal content is clicked', () => {
    const selectedItem = { type: 'Robots', name: 'Destrier', data: { description: 'test' } };
    render(<DetailModal selectedItem={selectedItem} onClose={mockOnClose} />);

    const content = screen.getByText('Destrier');
    fireEvent.click(content);
    expect(mockOnClose).not.toHaveBeenCalled();
  });

  it('calls onClose when Escape key is pressed', () => {
    const selectedItem = { type: 'Robots', name: 'Destrier', data: { description: 'test' } };
    render(<DetailModal selectedItem={selectedItem} onClose={mockOnClose} />);

    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });
    expect(mockOnClose).toHaveBeenCalledTimes(1);
  });

  it('does not call onClose when other keys are pressed', () => {
    const selectedItem = { type: 'Robots', name: 'Destrier', data: { description: 'test' } };
    render(<DetailModal selectedItem={selectedItem} onClose={mockOnClose} />);

    fireEvent.keyDown(window, { key: 'Enter', code: 'Enter' });
    expect(mockOnClose).not.toHaveBeenCalled();
  });
});

it('keeps value and attribute ratings out of a tier-list modal', () => {
  render(<DetailModal selectedItem={{ name: 'Destrier', type: 'Robots', routeId: 'tiers', data: { description: 'Power tier rationale.' } }} onClose={() => {}} />);
  expect(screen.getByText('Power tier rationale.')).toBeInTheDocument();
  expect(screen.getByText('Main role')).toBeInTheDocument();
  expect(screen.getByText('Subroles')).toBeInTheDocument();
  expect(screen.queryByText('Value rating')).not.toBeInTheDocument();
  expect(screen.queryByText('Attribute ratings')).not.toBeInTheDocument();
});


it.each([['Robots', 'Destrier', 'Support', 'Beacon Runner'], ['Titans', 'Arthur', 'Tank', 'Brawler']])(
  'separates the main role from subroles in the %s value rating modal',
  (type, name, mainRole, subrole) => {
    render(<DetailModal selectedItem={{ name, type, data: {} }} onClose={() => {}} />);
    expect(screen.getByText('Value rating')).toBeInTheDocument();
    expect(screen.getByText('Main role').parentElement).toHaveTextContent(mainRole);
    expect(screen.getByText('Main role').parentElement.nextElementSibling).toContainElement(screen.getByText('Value rating'));
    expect(screen.getByText('Subroles').parentElement).toHaveTextContent(subrole);
    expect(screen.getByText('Subroles').parentElement).not.toHaveTextContent(mainRole);
  }
);

it('renders split showcase layout without modal-faded-bg for items with artwork and collapses for Specializations', () => {
  const { rerender } = render(
    <DetailModal selectedItem={{ type: 'Robots', name: 'Destrier', routeId: 'tiers', data: { description: 'Starter.' } }} onClose={() => {}} />
  );
  const dialog = screen.getByRole('dialog');
  expect(dialog.querySelector('.modal-faded-bg')).not.toBeInTheDocument();
  expect(dialog.querySelector('.showcase-modal')).toHaveClass('showcase-modal--split');
  expect(dialog.querySelector('.showcase-media img')).toBeInTheDocument();

  rerender(
    <DetailModal selectedItem={{ type: 'Specialization', name: 'Brawler', data: { description: 'Tanky.', isTitan: false, slots: [] } }} onClose={() => {}} />
  );
  expect(dialog.querySelector('.showcase-modal')).toHaveClass('showcase-modal--single');
  expect(dialog.querySelector('.showcase-media')).not.toBeInTheDocument();
});

it('shows inline tier badge in the title row for non-robot tier list categories', () => {
  render(
    <DetailModal selectedItem={{ type: 'Robot Weapons', name: 'Cryo', routeId: 'tiers', data: { description: 'Freezes enemies.' } }} onClose={() => {}} />
  );
  const titleRow = screen.getByRole('heading', { name: 'Cryo' }).closest('.modal-title-row');
  expect(titleRow).toBeInTheDocument();
  expect(titleRow.querySelector('.modal-tier-badge')).toHaveTextContent(/tier/i);
});
