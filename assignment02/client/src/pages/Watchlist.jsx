import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ChevronRight, X } from 'lucide-react';
import { watchlistAPI } from '../services/api';
import { Pagination, RowsSkeleton } from '../components';
import { FALLBACK_POSTER, onPosterError } from '../lib/poster';
import './Watchlist.css';

const PER_PAGE = 20;
const STATUS_OPTIONS = [
  { value: '', label: 'All' },
  { value: 'plan_to_watch', label: 'Plan to watch' },
  { value: 'watching', label: 'Watching' },
  { value: 'completed', label: 'Completed' },
  { value: 'on_hold', label: 'On hold' },
  { value: 'dropped', label: 'Dropped' }
];

const itemId = (item) => item.titleId?._id || item.titleId;

const Watchlist = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const filter = searchParams.get('status') || '';
  const page = parseInt(searchParams.get('page')) || 1;

  const [items, setItems] = useState(null);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [error, setError] = useState(null);
  const [listVersion, setListVersion] = useState(0);
  const refetch = () => setListVersion((v) => v + 1);

  useEffect(() => {
    let cancelled = false;
    const params = { page, limit: PER_PAGE, ...(filter && { status: filter }) };
    watchlistAPI.get(params)
      .then((response) => {
        if (cancelled) return;
        setItems(response.data.data.items || []);
        setPagination(response.data.pagination || { page: 1, pages: 1, total: 0 });
        setError(null);
      })
      .catch(() => {
        if (!cancelled) setError('Couldn’t load your watchlist.');
      });
    return () => {
      cancelled = true;
    };
  }, [page, filter, listVersion]);

  const changeFilter = (value) => {
    setSearchParams(value ? { status: value } : {});
  };

  const changePage = (next) => {
    const params = new URLSearchParams(searchParams);
    params.set('page', String(next));
    setSearchParams(params);
    window.scrollTo({ top: 0 });
  };

  const handleStatusChange = async (titleId, newStatus) => {
    const previous = items;
    setItems((list) => list.map((item) => (itemId(item) === titleId ? { ...item, status: newStatus } : item)));
    try {
      await watchlistAPI.update(titleId, { status: newStatus });
      if (filter) refetch();
    } catch {
      setItems(previous);
      toast.error('Couldn’t change status');
    }
  };

  const handleRemove = (item) => {
    const titleId = itemId(item);
    const name = item.titleId?.name || 'Title';
    let settled = false;

    const commit = async () => {
      if (settled) return;
      settled = true;
      try {
        await watchlistAPI.remove(titleId);
        refetch();
      } catch {
        toast.error('Couldn’t remove from watchlist');
        refetch();
      }
    };

    setItems((list) => list.filter((i) => itemId(i) !== titleId));

    toast(`Removed ${name}`, {
      action: {
        label: 'Undo',
        onClick: () => {
          if (settled) return;
          settled = true;
          refetch();
        },
      },
      onAutoClose: commit,
      onDismiss: commit,
    });
  };

  return (
    <div className="page">
      <h1 className="page-title watchlist-title">Watchlist</h1>

      <div className="watchlist-filters" role="group" aria-label="Status">
        {STATUS_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            className={`filter-btn ${filter === opt.value ? 'active' : ''}`}
            onClick={() => changeFilter(opt.value)}
            aria-pressed={filter === opt.value}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {error ? (
        <p className="form-error">{error}</p>
      ) : !items ? (
        <RowsSkeleton count={6} />
      ) : items.length === 0 ? (
        filter ? (
          <p className="muted">Nothing here with this status.</p>
        ) : (
          <div className="watchlist-empty">
            <p className="muted">Your watchlist is empty.</p>
            <Link to="/browse" className="btn btn-primary">Browse titles</Link>
          </div>
        )
      ) : (
        <>
          <div className="row-list">
            {items.map((item) => {
              const id = itemId(item);
              const title = item.titleId || {};
              const name = title.name || 'Unknown title';
              return (
                <div key={id} className="row watchlist-row">
                  <img
                    className="watchlist-thumb"
                    src={title.poster || FALLBACK_POSTER}
                    alt=""
                    loading="lazy"
                    onError={onPosterError}
                  />

                  <div className="watchlist-info">
                    <Link to={`/titles/${id}`} className="row-link watchlist-name">{name}</Link>
                    <div className="watchlist-meta">
                      {title.year > 0 && <span>{title.year}</span>}
                      {item.status === 'watching' && title.episodes > 0 && (
                        <span>Episode {item.progress || 0} of {title.episodes}</span>
                      )}
                    </div>
                  </div>

                  <div className="watchlist-controls row-control">
                    <select
                      value={item.status}
                      onChange={(e) => handleStatusChange(id, e.target.value)}
                      className="field status-select"
                      aria-label={`Status for ${name}`}
                    >
                      {STATUS_OPTIONS.slice(1).map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>

                    <button
                      onClick={() => handleRemove(item)}
                      className="remove-btn"
                      aria-label={`Remove ${name} from watchlist`}
                    >
                      <X size={16} aria-hidden="true" />
                    </button>
                  </div>

                  <ChevronRight className="row-cue" size={18} aria-hidden="true" />
                </div>
              );
            })}
          </div>

          <Pagination page={pagination.page} pages={pagination.pages} onPageChange={changePage} />
        </>
      )}
    </div>
  );
};

export default Watchlist;
