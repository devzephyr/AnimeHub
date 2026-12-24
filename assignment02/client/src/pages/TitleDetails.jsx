import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { m, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { titlesAPI, reviewsAPI, watchlistAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { DetailSkeleton } from '../components';
import { FALLBACK_POSTER, onPosterError } from '../lib/poster';
import { formatStatus, plural } from '../lib/format';
import { enter } from '../lib/motion';
import './TitleDetails.css';

const REVIEWS_PER_PAGE = 10;
const LONG_SYNOPSIS = 600;
const EMPTY_FORM = { rating: 5, text: '' };

const formatType = (type) => (type === 'ova' ? 'OVA' : type.charAt(0).toUpperCase() + type.slice(1));

const TitleDetails = () => {
  const { id } = useParams();
  const { isAuthenticated, user } = useAuth();

  const [title, setTitle] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [reviewsMeta, setReviewsMeta] = useState({ page: 1, pages: 1, total: 0 });
  const [loadingMore, setLoadingMore] = useState(false);
  const [myReview, setMyReview] = useState(null);
  const [watchlistStatus, setWatchlistStatus] = useState(null);
  const [watchlistBusy, setWatchlistBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [synopsisExpanded, setSynopsisExpanded] = useState(false);

  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewForm, setReviewForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setSynopsisExpanded(false);
        const [titleRes, reviewsRes] = await Promise.all([
          titlesAPI.getOne(id),
          reviewsAPI.getAll({ titleId: id, limit: REVIEWS_PER_PAGE })
        ]);

        setTitle(titleRes.data.data);
        setReviews(reviewsRes.data.data);
        setReviewsMeta(reviewsRes.data.pagination || { page: 1, pages: 1, total: reviewsRes.data.data.length });

        if (isAuthenticated) {
          try {
            const [myReviewRes, watchlistRes] = await Promise.all([
              reviewsAPI.getMyReview(id),
              watchlistAPI.check(id)
            ]);
            setMyReview(myReviewRes.data.data);
            setWatchlistStatus(watchlistRes.data.data);

            if (myReviewRes.data.data) {
              setReviewForm({
                rating: myReviewRes.data.data.rating,
                text: myReviewRes.data.data.text || ''
              });
            }
          } catch {
            // user-specific data is optional
          }
        }
      } catch {
        setError('Couldn’t load this title.');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [id, isAuthenticated]);

  const refreshTitle = async () => {
    const titleRes = await titlesAPI.getOne(id);
    setTitle(titleRes.data.data);
  };

  const runWatchlistAction = (request, messages) => {
    setWatchlistBusy(true);
    const promise = request().finally(() => setWatchlistBusy(false));
    toast.promise(promise, messages);
  };

  const handleAddToWatchlist = () =>
    runWatchlistAction(
      () => watchlistAPI.add({ titleId: id, status: 'plan_to_watch' }).then(() => {
        setWatchlistStatus({ inWatchlist: true, item: { status: 'plan_to_watch' } });
      }),
      { loading: 'Adding to watchlist…', success: 'Added to watchlist', error: 'Couldn’t add to watchlist' }
    );

  const handleRemoveFromWatchlist = () =>
    runWatchlistAction(
      () => watchlistAPI.remove(id).then(() => {
        setWatchlistStatus({ inWatchlist: false, item: null });
      }),
      { loading: 'Removing from watchlist…', success: 'Removed from watchlist', error: 'Couldn’t remove from watchlist' }
    );

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    const isUpdate = Boolean(myReview);

    try {
      if (isUpdate) {
        const response = await reviewsAPI.update(myReview._id, reviewForm);
        const updated = response.data.data;
        setMyReview(updated);
        setReviews((list) => list.map((r) => (r._id === updated._id ? { ...r, ...updated } : r)));
      } else {
        const response = await reviewsAPI.create({ titleId: id, ...reviewForm });
        setMyReview(response.data.data);
        setReviews((list) => [response.data.data, ...list]);
        setReviewsMeta((meta) => ({ ...meta, total: meta.total + 1 }));
      }
      setShowReviewForm(false);
      toast.success(isUpdate ? 'Review saved' : 'Review posted');
      await refreshTitle();
    } catch {
      toast.error(isUpdate ? 'Couldn’t save review' : 'Couldn’t post review');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteReview = () => {
    if (!myReview) return;

    const deleted = myReview;
    const previousForm = reviewForm;
    let settled = false;

    const restore = () => {
      setMyReview(deleted);
      setReviews((list) => [deleted, ...list.filter((r) => r._id !== deleted._id)]);
      setReviewsMeta((meta) => ({ ...meta, total: meta.total + 1 }));
      setReviewForm(previousForm);
    };

    const commit = async () => {
      if (settled) return;
      settled = true;
      try {
        await reviewsAPI.delete(deleted._id);
        await refreshTitle();
      } catch {
        toast.error('Couldn’t delete review');
        restore();
      }
    };

    setMyReview(null);
    setReviews((list) => list.filter((r) => r._id !== deleted._id));
    setReviewsMeta((meta) => ({ ...meta, total: Math.max(0, meta.total - 1) }));
    setReviewForm(EMPTY_FORM);
    setShowReviewForm(false);

    toast('Review deleted', {
      action: {
        label: 'Undo',
        onClick: () => {
          if (settled) return;
          settled = true;
          restore();
        },
      },
      onAutoClose: commit,
      onDismiss: commit,
    });
  };

  const handleShowMoreReviews = async () => {
    setLoadingMore(true);
    try {
      const nextPage = reviewsMeta.page + 1;
      const res = await reviewsAPI.getAll({ titleId: id, limit: REVIEWS_PER_PAGE, page: nextPage });
      setReviews((list) => {
        const seen = new Set(list.map((r) => r._id));
        return [...list, ...res.data.data.filter((r) => !seen.has(r._id))];
      });
      setReviewsMeta(res.data.pagination);
    } catch {
      toast.error('Couldn’t load more reviews');
    } finally {
      setLoadingMore(false);
    }
  };

  if (loading) return <div className="page"><DetailSkeleton /></div>;
  if (error || !title) return <div className="page"><p className="form-error">{error || 'Title not found.'}</p></div>;

  const synopsisIsLong = title.synopsis?.length > LONG_SYNOPSIS;
  const hasMoreReviews = reviewsMeta.page < reviewsMeta.pages;
  const isMine = (review) => Boolean(user?._id) && review.userId?._id === user._id;
  // While editing, the form holds the user's review, so it isn't listed a second time.
  const orderedReviews = [
    ...(showReviewForm ? [] : reviews.filter(isMine)),
    ...reviews.filter((r) => !isMine(r)),
  ];
  const showReviews = isAuthenticated || reviews.length > 0;

  return (
    <div className="page">
      <div className="title-hero enter">
        <div className="title-poster-large">
          <img src={title.poster || FALLBACK_POSTER} alt="" onError={onPosterError} />
        </div>

        <div className="title-info-large">
          <h1 className="page-title">{title.name}</h1>

          <div className="title-meta-row">
            {title.type && <span>{formatType(title.type)}</span>}
            {title.year > 0 && <span>{title.year}</span>}
            {title.episodes > 0 && <span>{plural(title.episodes, 'episode', 'episodes')}</span>}
            {title.status && <span>{formatStatus(title.status)}</span>}
            {title.studio && <span>{title.studio}</span>}
          </div>

          {title.rating?.average > 0 && (
            <div className="rating-large">
              <span className="rating-value">★ {title.rating.average.toFixed(1)}</span>
              <span className="muted">{plural(title.rating.count, 'review', 'reviews')}</span>
            </div>
          )}

          {title.genres?.length > 0 && (
            <div className="genres-list">
              {title.genres.map((genre) => (
                <Link key={genre} to={`/browse?genre=${encodeURIComponent(genre)}`} className="genre-link">
                  {genre}
                </Link>
              ))}
            </div>
          )}

          {title.synopsis && (
            <div className="synopsis">
              <p className={synopsisIsLong && !synopsisExpanded ? 'is-clamped' : undefined}>
                {title.synopsis}
              </p>
              {synopsisIsLong && (
                <button
                  type="button"
                  className="text-button"
                  onClick={() => setSynopsisExpanded((v) => !v)}
                  aria-expanded={synopsisExpanded}
                >
                  {synopsisExpanded ? 'Show less' : 'Show more'}
                </button>
              )}
            </div>
          )}

          {isAuthenticated && (
            <div className="user-actions">
              <button
                onClick={watchlistStatus?.inWatchlist ? handleRemoveFromWatchlist : handleAddToWatchlist}
                className="btn btn-secondary"
                disabled={watchlistBusy}
              >
                {watchlistStatus?.inWatchlist ? 'Remove from watchlist' : 'Add to watchlist'}
              </button>
            </div>
          )}
        </div>
      </div>

      {showReviews && (
        <section className="reviews-section">
          <div className="section-header">
            <h2 className="section-title">Reviews</h2>
            {isAuthenticated && !showReviewForm && (
              <button
                onClick={() => setShowReviewForm(true)}
                className="btn btn-secondary btn-sm"
                aria-controls="review-form"
              >
                {myReview ? 'Edit your review' : 'Write review'}
              </button>
            )}
          </div>

          <AnimatePresence initial={false}>
            {showReviewForm && isAuthenticated && (
              <m.form key="review-form" id="review-form" onSubmit={handleReviewSubmit} className="review-form" {...enter}>
                <div className="form-group">
                  <span className="label" id="rating-label">Rating</span>
                  <div className="rating-input" role="group" aria-labelledby="rating-label">
                    {Array.from({ length: 10 }, (_, i) => (
                      <button
                        key={i}
                        type="button"
                        className={`rating-star ${i < reviewForm.rating ? 'active' : ''}`}
                        onClick={() => setReviewForm({ ...reviewForm, rating: i + 1 })}
                        aria-label={`Rate ${i + 1} out of 10`}
                        aria-pressed={reviewForm.rating === i + 1}
                      >
                        ★
                      </button>
                    ))}
                    <span className="rating-display">{reviewForm.rating}/10</span>
                  </div>
                </div>

                <div className="form-group">
                  <label className="label" htmlFor="review-text">Review</label>
                  <textarea
                    id="review-text"
                    className="field"
                    value={reviewForm.text}
                    onChange={(e) => setReviewForm({ ...reviewForm, text: e.target.value })}
                    rows={4}
                    maxLength={5000}
                  />
                </div>

                <div className="form-actions">
                  <button type="submit" disabled={submitting} className="btn btn-primary">
                    {submitting ? 'Saving…' : myReview ? 'Save review' : 'Post review'}
                  </button>
                  <button type="button" onClick={() => setShowReviewForm(false)} className="btn btn-secondary">
                    Cancel
                  </button>
                  {myReview && (
                    <button type="button" onClick={handleDeleteReview} className="btn btn-danger review-delete">
                      Delete review
                    </button>
                  )}
                </div>
              </m.form>
            )}
          </AnimatePresence>

          {orderedReviews.length === 0 ? (
            !showReviewForm && <p className="muted">No reviews yet.</p>
          ) : (
            <div className="reviews-list">
              <AnimatePresence initial={false}>
                {orderedReviews.map((review) => (
                  <m.article key={review._id} className="review" {...enter}>
                    <div className="review-header">
                      <span className="reviewer-name">
                        {isMine(review) ? 'You' : review.userId?.username || 'Anonymous'}
                      </span>
                      <span className="review-rating">★ {review.rating}/10</span>
                    </div>
                    {review.text && <p className="review-text">{review.text}</p>}
                  </m.article>
                ))}
              </AnimatePresence>
            </div>
          )}

          {hasMoreReviews && (
            <button
              type="button"
              className="btn btn-secondary show-more"
              onClick={handleShowMoreReviews}
              disabled={loadingMore}
            >
              {loadingMore ? 'Loading…' : 'Show more reviews'}
            </button>
          )}
        </section>
      )}
    </div>
  );
};

export default TitleDetails;
