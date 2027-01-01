import React, { useState } from 'react';
import './ShopLogo.css';

// Known shops use domains for accurate results. Other shops use name lookup.
const DOMAINS = {
  migros: 'migros.ch', coop: 'coop.ch', aldi: 'aldi-suisse.ch',
  'aldi suisse': 'aldi-suisse.ch', lidl: 'lidl.ch', denner: 'denner.ch',
  "otto's": 'ottos.ch', ottos: 'ottos.ch', 'otto’s': 'ottos.ch',
};

function normalize(name) {
  return String(name ?? '').trim().toLocaleLowerCase('de-CH');
}

export default function ShopLogo({ name, domain, size = 44, className = '' }) {
  const [failed, setFailed] = useState(false);
  const token = import.meta.env.VITE_LOGO_DEV_TOKEN;
  const label = String(name || 'Geschäft').trim();
  const chosenDomain = domain || DOMAINS[normalize(label)];
  const identifier = chosenDomain
    ? encodeURIComponent(chosenDomain)
    : `name/${encodeURIComponent(label)}`;
  const url = token && label
    ? `https://img.logo.dev/${identifier}?token=${encodeURIComponent(token)}&size=128&format=png&fallback=404`
    : null;

  return (
    <span className={`mobuwi-shop-logo ${className}`} style={{ width: size, height: size }}>
      {!failed && url ? (
        <img src={url} alt={`${label} Logo`} loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          onError={() => setFailed(true)} />
      ) : (
        <span className="mobuwi-shop-logo-fallback" aria-label={`${label} ohne Logo`}>
          {label.slice(0, 2).toLocaleUpperCase('de-CH')}
        </span>
      )}
    </span>
  );
}
