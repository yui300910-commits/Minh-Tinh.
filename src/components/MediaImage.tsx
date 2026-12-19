import { ImageOff } from 'lucide-react';
import { useState } from 'react';
import { safeUrl } from '../lib/constants';

interface MediaImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function MediaImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel,
}: MediaImageProps) {
  const [failed, setFailed] = useState(false);
  const validSrc = safeUrl(src);

  if (!validSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F1ECE4] text-[#665F58] p-4 text-center ${className}`}
      >
        <ImageOff className="w-5 h-5 mb-2 opacity-60" strokeWidth={1.5} />
        {fallbackLabel && (
          <span className="font-serif text-xs text-[#665F58] line-clamp-2">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={validSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
