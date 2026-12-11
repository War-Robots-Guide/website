import { useState } from 'react';
import { X } from 'lucide-react';
import { ModalOverlay } from './ModalOverlay';

/**
 * Shared split-panel modal shell for item showcases.
 * Pins artwork on desktop while scrolling details independently, collapses to
 * a single column when artwork is missing or fails to load, and stacks on mobile.
 */
export function ShowcaseModal({
  titleId,
  onClose,
  image = null,
  imageAlt = '',
  size = 'default',
  header,
  children,
}) {
  const [failedImage, setFailedImage] = useState(null);
  const hasArtwork = Boolean(image) && failedImage !== image;

  const modalClasses = [
    'modal-content',
    'showcase-modal',
    'text-left',
    hasArtwork ? 'showcase-modal--split' : 'showcase-modal--single',
    size === 'wide' ? 'showcase-modal--wide' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <ModalOverlay titleId={titleId} onClose={onClose}>
      <div className={modalClasses}>
        {hasArtwork && (
          <div className="showcase-media">
            <div className="showcase-media-frame">
              <img
                src={image}
                alt={imageAlt}
                className="showcase-media-img"
                onError={() => setFailedImage(image)}
              />
            </div>
          </div>
        )}

        <div className="showcase-header modal-header">
          <div className="showcase-header-content">{header}</div>
          <button className="modal-close-btn" onClick={onClose} aria-label="Close modal">
            <X size={20} />
          </button>
        </div>

        <div className="showcase-body modal-body">{children}</div>
      </div>
    </ModalOverlay>
  );
}
