import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { titlesAPI } from '../services/api';
import { TitleCard, GridSkeleton } from '../components';
import './Home.css';

const SECTIONS = [
  { key: 'top', title: 'Top rated', to: '/browse?sort=-rating.average' },
  { key: 'recent', title: 'Recently added', to: '/browse' },
];

const Home = () => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    Promise.all([
      titlesAPI.getTopRated({ limit: 6 }),
      titlesAPI.getAll({ limit: 6, sort: '-createdAt' })
    ])
      .then(([topRatedRes, recentRes]) => {
        setData({ top: topRatedRes.data.data, recent: recentRes.data.data });
      })
      .catch((err) => {
        setError('Couldn’t load titles.');
        console.error(err);
      });
  }, []);

  if (error) {
    return (
      <div className="page home-error">
        <p className="form-error">{error}</p>
        <button className="btn btn-secondary" onClick={() => window.location.reload()}>Reload page</button>
      </div>
    );
  }

  return (
    <div className="page">
      <h1 className="sr-only">AnimeHub</h1>
      {SECTIONS.map((section) => {
        const items = data?.[section.key];
        if (data && items.length === 0) return null;
        return (
          <section key={section.key} className="home-section">
            <div className="section-header">
              <h2 className="section-title">{section.title}</h2>
              <Link to={section.to} className="view-all">View all</Link>
            </div>
            {data ? (
              <div className="title-grid">
                {items.map((title, i) => (
                  <div key={title._id} className="enter" style={{ '--i': i }}>
                    <TitleCard title={title} />
                  </div>
                ))}
              </div>
            ) : (
              <GridSkeleton count={6} />
            )}
          </section>
        );
      })}
    </div>
  );
};

export default Home;
