import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { ShowcaseModal } from './ShowcaseModal';

describe('ShowcaseModal', () => {
  it('renders split layout with artwork frame, header, body, and close button', () => {
    const onClose = vi.fn();
    render(
      <ShowcaseModal
        titleId="test-modal-title"
        onClose={onClose}
        image="/images/items/Bagliore.png"
        imageAlt="Bagliore"
        header={<h3 id="test-modal-title">Bagliore</h3>}
      >
        <p>Modal details</p>
      </ShowcaseModal>
    );

    const dialog = screen.getByRole('dialog', { name: 'Bagliore' });
    const content = dialog.querySelector('.showcase-modal');
    expect(content).toHaveClass('showcase-modal--split');
    expect(content).not.toHaveClass('showcase-modal--wide');
    expect(dialog.querySelector('.showcase-media')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Bagliore' })).toHaveAttribute('src', '/images/items/Bagliore.png');
    expect(screen.getByText('Modal details')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Close modal' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('collapses cleanly to single-column mode when image is omitted', () => {
    render(
      <ShowcaseModal
        titleId="spec-title"
        onClose={() => {}}
        image={null}
        header={<h3 id="spec-title">Brawler/Tank</h3>}
      >
        <p>Specialization slots</p>
      </ShowcaseModal>
    );

    const dialog = screen.getByRole('dialog', { name: 'Brawler/Tank' });
    expect(dialog.querySelector('.showcase-modal')).toHaveClass('showcase-modal--single');
    expect(dialog.querySelector('.showcase-media')).not.toBeInTheDocument();
  });

  it('collapses to single-column on image error and restores split mode when image changes', () => {
    const { rerender } = render(
      <ShowcaseModal
        titleId="swap-title"
        onClose={() => {}}
        image="/images/items/Broken.png"
        imageAlt="Broken"
        header={<h3 id="swap-title">Broken</h3>}
      >
        <p>Body</p>
      </ShowcaseModal>
    );

    const dialog = screen.getByRole('dialog');
    fireEvent.error(screen.getByRole('img', { name: 'Broken' }));
    expect(dialog.querySelector('.showcase-modal')).toHaveClass('showcase-modal--single');
    expect(dialog.querySelector('.showcase-media')).not.toBeInTheDocument();

    rerender(
      <ShowcaseModal
        titleId="swap-title"
        onClose={() => {}}
        image="/images/items/Bagliore.png"
        imageAlt="Bagliore"
        header={<h3 id="swap-title">Bagliore</h3>}
      >
        <p>Body</p>
      </ShowcaseModal>
    );

    expect(dialog.querySelector('.showcase-modal')).toHaveClass('showcase-modal--split');
    expect(screen.getByRole('img', { name: 'Bagliore' })).toBeInTheDocument();
  });

  it('applies wide modifier class when size is wide and keeps close button separate from header content', () => {
    render(
      <ShowcaseModal
        titleId="wide-title"
        onClose={() => {}}
        image="/images/items/Bagliore.png"
        imageAlt="Bagliore"
        size="wide"
        header={<h2 id="wide-title">Very Long Ultimate Robot Build Name With Multiple Tags</h2>}
      >
        <p>Build panels</p>
      </ShowcaseModal>
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog.querySelector('.showcase-modal')).toHaveClass('showcase-modal--wide');
    const header = dialog.querySelector('.showcase-header');
    expect(header.querySelector('.showcase-header-content')).toBeInTheDocument();
    expect(header.querySelector('.modal-close-btn')).toBeInTheDocument();
  });
});
