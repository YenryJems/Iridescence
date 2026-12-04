import React, { useState } from 'react';

export default function BrandLogo({
  className = 'h-5 w-5',
  imgClassName = 'h-full w-full object-contain',
}) {
  const [imgFailed, setImgFailed] = useState(false);

  if (!imgFailed) {
    return (
      <img
        src="/logo.png"
        alt="Iridescence"
        onError={() => setImgFailed(true)}
        className={imgClassName}
      />
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12 2.5C7.6 5.2 5 9.3 5 13.8C5 17.8 8.1 21 12 21C15.9 21 19 17.8 19 13.8C19 9.3 16.4 5.2 12 2.5Z"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path
        d="M12 7V17.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M12 12.2L15.8 9.8M12 14.8L8.2 12.4"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
      />
    </svg>
  );
}
