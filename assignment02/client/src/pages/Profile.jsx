import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { m } from 'motion/react';
import { toast } from 'sonner';
import { ChevronRight, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { authAPI, reviewsAPI } from '../services/api';
import { ProfileSkeleton } from '../components';
import { firstGrapheme } from '../lib/format';
import { enter } from '../lib/motion';
import './Profile.css';

const REVIEWS_PER_PAGE = 5;
const EMPTY_PASSWORDS = { currentPassword: '', newPassword: '', confirmPassword: '' };

const Profile = () => {
  const { user, updateUser } = useAuth();
  const [reviews, setReviews] = useState(null);
  const [reviewsMeta, setReviewsMeta] = useState({ page: 1, pages: 1 });
  const [loadingMore, setLoadingMore] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  // Only one form is open at a time: 'profile', 'password' or null.
  const [openForm, setOpenForm] = useState(null);
  const [formData, setFormData] = useState({ username: '', avatar: '' });
  const [passwordData, setPasswordData] = useState(EMPTY_PASSWORDS);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const userId = user?._id;

  useEffect(() => {
    setAvatarFailed(false);
  }, [user?.avatar]);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    reviewsAPI.getAll({ userId, limit: REVIEWS_PER_PAGE })
      .then((res) => {
        if (cancelled) return;
        setReviews(res.data.data);
        setReviewsMeta(res.data.pagination || { page: 1, pages: 1 });
      })
      .catch(() => {
        if (cancelled) return;
        setReviews([]);
        toast.error('Couldn’t load your reviews');
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const openProfileForm = () => {
    setError(null);
    setFormData({ username: user.username, avatar: user.avatar || '' });
    setOpenForm('profile');
  };

  const openPasswordForm = () => {
    setError(null);
    setPasswordData(EMPTY_PASSWORDS);
    setOpenForm('password');
  };

  const closeForm = () => {
    setError(null);
    setOpenForm(null);
  };

  const handleProfileUpdate = async (e) => {
    e.preventDefault();
    setError(null);

    const username = formData.username.trim();
    if (username.length < 3 || username.length > 30) {
      setError('Username must be 3 to 30 characters.');
      return;
    }
    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
      setError('Username can only use letters, numbers and underscores.');
      return;
    }

    setSaving(true);
    try {
      const response = await authAPI.updateMe({ ...formData, username });
      updateUser(response.data.data);
      setOpenForm(null);
      toast.success('Profile saved');
    } catch (err) {
      setError(err.response?.data?.errors?.[0]?.message || err.response?.data?.message || 'Couldn’t save your profile.');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setError(null);

    if (passwordData.newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setError('New passwords don’t match.');
      return;
    }

    setSaving(true);
    try {
      await authAPI.changePassword({
        currentPassword: passwordData.currentPassword,
        newPassword: passwordData.newPassword
      });
      setOpenForm(null);
      setPasswordData(EMPTY_PASSWORDS);
      toast.success('Password changed');
    } catch (err) {
      setError(err.response?.data?.message || 'Couldn’t change your password.');
    } finally {
      setSaving(false);
    }
  };

  const handleShowMoreReviews = async () => {
    setLoadingMore(true);
    try {
      const res = await reviewsAPI.getAll({ userId, limit: REVIEWS_PER_PAGE, page: reviewsMeta.page + 1 });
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

  if (!user || reviews === null) return <div className="page"><ProfileSkeleton /></div>;

  const initial = firstGrapheme(user.username);
  const titleIdOf = (review) => review.titleId?._id || review.titleId?.id;

  return (
    <div className="page">
      <div className="profile-header enter">
        <div className="profile-avatar">
          {user.avatar && !avatarFailed ? (
            <img src={user.avatar} alt="" onError={() => setAvatarFailed(true)} />
          ) : (
            <span className="avatar-placeholder" aria-hidden="true">
              {initial || <UserIcon size={32} />}
            </span>
          )}
        </div>
        <div className="profile-info">
          <h1 className="page-title">{user.username}</h1>
          <p className="profile-email">{user.email}</p>
        </div>
        {!openForm && (
          <div className="profile-actions">
            <button onClick={openProfileForm} className="btn btn-secondary btn-sm">Edit profile</button>
            <button onClick={openPasswordForm} className="btn btn-secondary btn-sm">Change password</button>
          </div>
        )}
      </div>

      {openForm === 'profile' && (
        <m.form key="profile-form" onSubmit={handleProfileUpdate} className="form-stack profile-form" noValidate {...enter}>
          <div className="form-group">
            <label className="label" htmlFor="username">Username</label>
            <input
              type="text"
              id="username"
              className="field"
              value={formData.username}
              onChange={(e) => setFormData({ ...formData, username: e.target.value })}
              maxLength={30}
              autoComplete="username"
            />
          </div>

          <div className="form-group">
            <label className="label" htmlFor="avatar">Avatar URL</label>
            <input
              type="url"
              id="avatar"
              className="field"
              value={formData.avatar}
              onChange={(e) => setFormData({ ...formData, avatar: e.target.value })}
            />
          </div>

          {error && <p className="form-error appear" role="alert">{error}</p>}

          <div className="form-actions">
            <button type="submit" disabled={saving} className="btn btn-primary">
              {saving ? 'Saving…' : 'Save profile'}
            </button>
            <button type="button" onClick={closeForm} className="btn btn-secondary">Cancel</button>
          </div>
        </m.form>
      )}

      {openForm === 'password' && (
        <m.form key="password-form" onSubmit={handlePasswordChange} className="form-stack profile-form" noValidate {...enter}>
          <div className="form-group">
            <label className="label" htmlFor="currentPassword">Current password</label>
            <input
              type="password"
              id="currentPassword"
              className="field"
              value={passwordData.currentPassword}
              onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
              autoComplete="current-password"
            />
          </div>

          <div className="form-group">
            <label className="label" htmlFor="newPassword">New password</label>
            <input
              type="password"
              id="newPassword"
              className="field"
              value={passwordData.newPassword}
              onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
              autoComplete="new-password"
            />
          </div>

          <div className="form-group">
            <label className="label" htmlFor="confirmPassword">Confirm new password</label>
            <input
              type="password"
              id="confirmPassword"
              className="field"
              value={passwordData.confirmPassword}
              onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
              autoComplete="new-password"
            />
          </div>

          {error && <p className="form-error appear" role="alert">{error}</p>}

          <div className="form-actions">
            <button type="submit" disabled={saving} className="btn btn-primary">
              {saving ? 'Changing…' : 'Change password'}
            </button>
            <button type="button" onClick={closeForm} className="btn btn-secondary">Cancel</button>
          </div>
        </m.form>
      )}

      {reviews.length > 0 && (
        <section className="profile-reviews">
          <div className="section-header">
            <h2 className="section-title">Your reviews</h2>
          </div>
          <div className="row-list">
            {reviews.map((review) => {
              const titleId = titleIdOf(review);
              const name = review.titleId?.name || 'Unknown title';
              return (
                <div key={review._id} className="row profile-review">
                  <div className="profile-review-body">
                    <div className="profile-review-header">
                      {titleId ? (
                        <Link to={`/titles/${titleId}`} className="row-link profile-review-title">{name}</Link>
                      ) : (
                        <span className="profile-review-title">{name}</span>
                      )}
                      <span className="profile-review-rating">★ {review.rating}/10</span>
                    </div>
                    {review.text && <p className="profile-review-text">{review.text}</p>}
                  </div>
                  {titleId && <ChevronRight className="row-cue" size={18} aria-hidden="true" />}
                </div>
              );
            })}
          </div>
          {reviewsMeta.page < reviewsMeta.pages && (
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

export default Profile;
