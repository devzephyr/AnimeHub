import './Skeleton.css';

const Block = ({ className = '', style }) => <span className={`skeleton ${className}`} style={style} />;

export const GridSkeleton = ({ count = 12 }) => (
  <div className="title-grid" aria-hidden="true">
    {Array.from({ length: count }, (_, i) => (
      <div key={i}>
        <Block className="skeleton-poster" />
        <Block className="skeleton-text" style={{ width: '85%' }} />
        <Block className="skeleton-text" style={{ width: '45%' }} />
      </div>
    ))}
  </div>
);

export const RowsSkeleton = ({ count = 6, thumb = true }) => (
  <div className="row-list" aria-hidden="true">
    {Array.from({ length: count }, (_, i) => (
      <div key={i} className="row">
        {thumb && <Block className="skeleton-thumb" />}
        <div className="skeleton-row-lines">
          <Block className="skeleton-text" style={{ width: '40%' }} />
          <Block className="skeleton-text" style={{ width: '25%' }} />
        </div>
      </div>
    ))}
  </div>
);

export const DetailSkeleton = () => (
  <div className="skeleton-detail" aria-hidden="true">
    <Block className="skeleton-poster" />
    <div>
      <Block className="skeleton-title" style={{ width: '60%' }} />
      <Block className="skeleton-text" style={{ width: '35%' }} />
      <Block className="skeleton-text" style={{ width: '25%', marginTop: 16 }} />
      {Array.from({ length: 5 }, (_, i) => (
        <Block key={i} className="skeleton-text" style={{ width: i === 4 ? '55%' : '100%', marginTop: i ? 8 : 24 }} />
      ))}
    </div>
  </div>
);

export const ProfileSkeleton = () => (
  <div aria-hidden="true">
    <div className="skeleton-profile">
      <Block className="skeleton-avatar" />
      <div style={{ flex: 1 }}>
        <Block className="skeleton-title" style={{ width: '35%' }} />
        <Block className="skeleton-text" style={{ width: '50%' }} />
      </div>
    </div>
    <RowsSkeleton count={5} thumb={false} />
  </div>
);
