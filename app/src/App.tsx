import { t } from './texte/de';

export function App() {
  return (
    <main style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', background: '#0B0B0C', color: '#F4F2ED', fontFamily: 'system-ui, sans-serif', padding: 24, boxSizing: 'border-box' }}>
      <div style={{ textAlign: 'center', maxWidth: 420 }}>
        <h1 style={{ margin: 0, fontSize: 56, fontStyle: 'italic', fontWeight: 900, letterSpacing: '0.02em' }}>{t.app.name}</h1>
        <p style={{ margin: '6px 0 24px', fontSize: 12, fontWeight: 700, letterSpacing: '0.22em', color: '#8D8C93' }}>{t.app.zusatz}</p>
        <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5, color: '#C9C7CF' }}>{t.app.inArbeit}</p>
      </div>
    </main>
  );
}
