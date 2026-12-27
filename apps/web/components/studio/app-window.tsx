import { BRAND, BUILT_IN_LOOKS, type Look } from '@deskmood/core';
import { Painting } from '../painting';
import styles from './studio.module.css';

/** A drawing of the app's Looks page, simplified. Names and order are the app's own. */
export function AppWindow({ applied }: { applied: Look }) {
  return (
    <div className={styles.app}>
      <div className={styles.side}>
        <span className={styles.wordmark} style={{ color: 'light-dark(#16191b, #f1f2ef)' }}>
          {BRAND.name}
        </span>
        {['Home', 'Looks', 'Widgets', 'Sounds', 'Monitor', 'Rules', 'Settings'].map((page) => (
          <span key={page} style={page === 'Looks' ? { color: 'light-dark(#16191b, #f1f2ef)', fontWeight: 650 } : undefined}>
            {page}
          </span>
        ))}
      </div>
      <div className={styles.main}>
        <div className={styles.wordmark}>Looks</div>
        <div className={styles.tiles}>
          {BUILT_IN_LOOKS.map((look) => (
            <div key={look.id} className={styles.tile} data-applied={look.id === applied.id || undefined}>
              <Painting look={look} width={320} height={200} />
              <div>
                {look.name}
                {look.id === applied.id && <span className={styles.applied}>Applied</span>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
