import React, { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import ThemeToggleButton from '../components/ThemeToggleButton.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { apiRequest } from '../services/api.js';

const QUESTIONS = [
  'How clean was your room?',
  'Was the staff helpful and friendly?',
  'Was the check-in / check-out process smooth?',
  'How comfortable was your bed and bedding?',
  'How satisfied were you with the room amenities?',
  'Was the room service timely and courteous?',
  'How was the food and culinary quality (if availed)?',
  'Did you feel safe and secure during your stay?',
  'Was the hotel location and environment pleasant?',
  'Would you recommend Hotel Paradise to friends and family?'
];

const OPTIONS = ['Strongly Agree', 'Agree', 'Disagree', 'Strongly Disagree'];

export default function ReviewPage() {
  const { reservationId } = useParams();
  const { customer, customerToken } = useAuth();
  const [answers, setAnswers] = useState({});
  const [message, setMessage] = useState(null);
  const [alreadySubmitted, setAlreadySubmitted] = useState(false);

  useEffect(() => {
    if (!customerToken || !reservationId) return;
    apiRequest(`/api/reviews/${reservationId}`, { token: customerToken })
      .then((res) => {
        if (res.already_submitted) {
          setAlreadySubmitted(true);
          setMessage({
            type: 'warning',
            text: 'Review has already been submitted for this reservation.'
          });
        }
      })
      .catch((err) => {
        setMessage({ type: 'danger', text: err.message });
      });
  }, [customerToken, reservationId]);

  if (!customer || !customerToken) {
    return <Navigate to="/customer" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage(null);
    try {
      const res = await apiRequest('/api/reviews', {
        method: 'POST',
        token: customerToken,
        body: {
          reservation_id: Number(reservationId),
          ...answers
        }
      });
      setAlreadySubmitted(true);
      setMessage({ type: 'success', text: res.message });
    } catch (err) {
      setMessage({ type: 'danger', text: err.message });
    }
  };

  return (
    <div className="customer-shell page-shell">
      <header className="top-navbar">
        <Link to="/" className="brand-logo">
          <span>🏨</span> HOTEL PARADISE
        </Link>
        <div className="d-flex align-items-center gap-3">
          <ThemeToggleButton />
          <Link
            to="/customer"
            className="btn btn-outline-light btn-sm rounded-pill px-3"
            style={{ color: 'var(--text-primary)', borderColor: 'var(--border-color)' }}
          >
            ← Back to Portal
          </Link>
        </div>
      </header>

      <main className="container-fluid py-4">
        <div className="review-container">
          <h2 className="review-title">Customer Feedback Experience</h2>
          <p className="text-center text-muted small mb-4">
            Please rate your experience with Reservation #{reservationId}
          </p>

          {message && (
            <div className={`alert alert-${message.type} text-center`}>{message.text}</div>
          )}

          <form onSubmit={handleSubmit}>
            {QUESTIONS.map((question, idx) => {
              const qKey = `q${idx + 1}`;
              return (
                <div className="question-card" key={qKey}>
                  <label className="form-label d-block fw-semibold mb-2">
                    <strong>Q{idx + 1}.</strong> {question}
                  </label>
                  <div className="d-flex flex-wrap gap-3 pt-1">
                    {OPTIONS.map((opt) => {
                      const inputId = `${qKey}-${opt.replace(/\s+/g, '').toLowerCase()}`;
                      return (
                        <div className="form-check form-check-inline" key={opt}>
                          <input
                            className="form-check-input"
                            type="radio"
                            name={qKey}
                            id={inputId}
                            value={opt}
                            checked={answers[qKey] === opt}
                            disabled={alreadySubmitted}
                            onChange={() => setAnswers((prev) => ({ ...prev, [qKey]: opt }))}
                            required
                          />
                          <label className="form-check-label" htmlFor={inputId}>
                            {opt}
                          </label>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            <div className="text-center mt-4 pt-2">
              {!alreadySubmitted && (
                <button
                  type="submit"
                  className="btn btn-success px-4 py-2 rounded-pill fw-semibold me-2"
                >
                  <i className="bi bi-send me-1"></i> Submit Review
                </button>
              )}
              <Link to="/customer" className="btn btn-outline-secondary px-4 py-2 rounded-pill">
                {alreadySubmitted ? 'Back to Portal' : 'Cancel'}
              </Link>
            </div>
          </form>
        </div>
      </main>

      <footer className="footer-accent">
        &copy; {new Date().getFullYear()} Hotel Paradise. All rights reserved.
      </footer>
    </div>
  );
}
