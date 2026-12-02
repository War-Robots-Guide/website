import { useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

const focusableSelector = 'a[href], button, input, select, textarea, [tabindex]';

export function ModalOverlay({ titleId, onClose, children }) {
  const modalRef = useRef(null);

  useLayoutEffect(() => {
    const modal = modalRef.current;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    const background = [...document.body.children].filter(element =>
      element !== modal && !element.hasAttribute('inert')
    );

    document.body.style.overflow = 'hidden';
    background.forEach(element => element.setAttribute('inert', ''));
    const initialFocus = modal.querySelector('[data-modal-initial-focus]') ?? modal.querySelector('.modal-close-btn');
    (initialFocus ?? modal).focus({ preventScroll: true });

    return () => {
      document.body.style.overflow = previousOverflow;
      background.forEach(element => element.removeAttribute('inert'));
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = event => {
      if (event.key === 'Escape') onClose();
      if (event.key !== 'Tab' || event.defaultPrevented) return;

      const modal = modalRef.current;
      const tabStops = [...modal.querySelectorAll(focusableSelector)].filter(element =>
        element.tabIndex >= 0 && !element.matches(':disabled') && element.getClientRects().length > 0 &&
        getComputedStyle(element).visibility === 'visible'
      );
      const first = tabStops[0];
      const last = tabStops.at(-1);
      const focused = document.activeElement;

      if (!tabStops.includes(focused) || focused === (event.shiftKey ? first : last)) {
        event.preventDefault();
        const next = event.shiftKey ? last : first;
        (next ?? modal).focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return createPortal(
    <div
      className="modal-overlay"
      ref={modalRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
      onClick={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {children}
    </div>,
    document.body
  );
}
