import { Link } from 'react-router-dom';
import './NotFound.css';

const NotFound = () => {
  return (
    <div className="page not-found">
      <h1 className="page-title">Page not found</h1>
      <p className="muted">Error 404</p>
      <Link to="/" className="btn btn-primary">Go to home page</Link>
    </div>
  );
};

export default NotFound;
