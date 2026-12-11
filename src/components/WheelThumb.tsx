import React, { useEffect, useState } from 'react';
import {
  WheelIconId,
  findDefaultExercise,
  findDefaultGroup,
  inferExerciseMedia,
  normalizeExerciseAssetUrl,
  renderWheelIcon,
} from '../utils/wheelConfig';

export const WheelThumb: React.FC<{
  src?: string;
  fallbackIcon?: WheelIconId;
  alt: string;
  size?: number;
  shape?: 'rounded' | 'circle';
  className?: string;
}> = ({ src, fallbackIcon = 'dumbbell', alt, size = 34, shape = 'rounded', className }) => {
  const primarySrc = normalizeExerciseAssetUrl(src);
  const backupSrc =
    findDefaultExercise(alt)?.imageUrl ||
    findDefaultGroup(alt)?.imageUrl ||
    inferExerciseMedia(alt, fallbackIcon).imageUrl;

  const [failedPrimary, setFailedPrimary] = useState(false);
  const [failedBackup, setFailedBackup] = useState(false);

  useEffect(() => {
    setFailedPrimary(false);
    setFailedBackup(false);
  }, [primarySrc, backupSrc]);

  const effectiveSrc = !failedPrimary && primarySrc ? primarySrc : (!failedBackup ? backupSrc : undefined);

  if (!effectiveSrc) {
    return (
      <span
        className={className}
        style={{
          width: size,
          height: size,
          borderRadius: shape === 'circle' ? '50%' : '10px',
          backgroundColor: 'var(--color-bg-input)',
          border: '1px solid var(--color-border)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        {renderWheelIcon(fallbackIcon, Math.max(14, Math.round(size * 0.5)))}
      </span>
    );
  }

  return (
    <img
      src={effectiveSrc}
      alt={alt}
      loading="lazy"
      onError={() => {
        if (!failedPrimary && primarySrc) {
          setFailedPrimary(true);
        } else {
          setFailedBackup(true);
        }
      }}
      className={className}
      style={{
        width: size,
        height: size,
        borderRadius: shape === 'circle' ? '50%' : '10px',
        objectFit: 'contain',
        padding: '2px',
        border: '1px solid var(--color-border)',
        flexShrink: 0,
        backgroundColor: '#ffffff',
        display: 'block',
      }}
    />
  );
};
