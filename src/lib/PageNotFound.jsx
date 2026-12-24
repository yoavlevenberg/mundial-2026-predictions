import { Link } from 'react-router-dom';

export default function PageNotFound() {
  return (
    <div dir="rtl" className="min-h-screen flex items-center justify-center p-6">
      <div className="text-center">
        <h1 className="text-6xl font-light mb-2">404</h1>
        <p className="mb-6">העמוד לא נמצא</p>
        <Link to="/" className="underline">חזרה לדף הבית</Link>
      </div>
    </div>
  );
}
