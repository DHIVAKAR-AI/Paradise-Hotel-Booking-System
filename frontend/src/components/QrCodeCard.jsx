import React, { useState } from 'react';

export default function QrCodeCard() {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="text-center">
      {!imgFailed ? (
        <img
          src="/images/qr.jpeg"
          alt="UPI QR Code"
          className="upi-qr-image"
          style={{
            maxWidth: '160px',
            width: '100%',
            borderRadius: '12px',
            border: '3px solid var(--gold)',
            boxShadow: '0 8px 25px rgba(0, 0, 0, 0.4)',
            margin: '1rem 0'
          }}
          onError={() => setImgFailed(true)}
        />
      ) : (
        <div
          className="mx-auto my-3 p-3 bg-white rounded-3 d-inline-flex align-items-center justify-content-center"
          style={{
            width: '160px',
            height: '160px',
            border: '3px solid var(--gold)',
            boxShadow: '0 8px 25px rgba(0, 0, 0, 0.4)'
          }}
          aria-label="Hotel Paradise UPI QR Code"
        >
          <svg viewBox="0 0 100 100" width="132" height="132" fill="#0b0f19">
            <rect x="4" y="4" width="28" height="28" rx="3" fill="none" stroke="#0b0f19" strokeWidth="6" />
            <rect x="12" y="12" width="12" height="12" />
            <rect x="68" y="4" width="28" height="28" rx="3" fill="none" stroke="#0b0f19" strokeWidth="6" />
            <rect x="76" y="12" width="12" height="12" />
            <rect x="4" y="68" width="28" height="28" rx="3" fill="none" stroke="#0b0f19" strokeWidth="6" />
            <rect x="12" y="76" width="12" height="12" />
            <rect x="40" y="8" width="8" height="8" />
            <rect x="52" y="12" width="8" height="12" />
            <rect x="38" y="28" width="10" height="8" />
            <rect x="10" y="42" width="10" height="8" />
            <rect x="28" y="40" width="12" height="10" />
            <rect x="46" y="44" width="12" height="12" fill="#b8860b" />
            <rect x="64" y="40" width="10" height="10" />
            <rect x="82" y="42" width="12" height="8" />
            <rect x="12" y="54" width="14" height="8" />
            <rect x="38" y="62" width="10" height="12" />
            <rect x="54" y="62" width="12" height="8" />
            <rect x="74" y="58" width="18" height="10" />
            <rect x="42" y="80" width="12" height="14" />
            <rect x="62" y="74" width="10" height="10" />
            <rect x="78" y="76" width="16" height="16" />
          </svg>
        </div>
      )}
    </div>
  );
}
