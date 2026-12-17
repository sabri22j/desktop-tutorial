'use client';
import { useState } from 'react';

export default function Gallery({ photos = [], title }) {
  const [i, setI] = useState(0);
  if (!photos.length) return <div className="gallery nophoto">Aucune photo disponible</div>;
  const go = (d) => setI((i + d + photos.length) % photos.length);
  return (
    <div className="gallery">
      <div className="main">
        <img src={photos[i]} alt={`${title} — photo ${i + 1} sur ${photos.length} (démonstration)`} />
        {photos.length > 1 && (
          <>
            <button className="nav prev" onClick={() => go(-1)} aria-label="Photo précédente">‹</button>
            <button className="nav next" onClick={() => go(1)} aria-label="Photo suivante">›</button>
          </>
        )}
      </div>
      <div className="thumbs">
        {photos.map((p, k) => (
          <button key={k} className={k === i ? 'on' : ''} onClick={() => setI(k)} aria-label={`Afficher la photo ${k + 1}`}>
            <img src={p} alt="" />
          </button>
        ))}
      </div>
    </div>
  );
}
