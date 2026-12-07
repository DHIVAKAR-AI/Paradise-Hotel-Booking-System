import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ThemeToggleButton from '../components/ThemeToggleButton.jsx';
import QrCodeCard from '../components/QrCodeCard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { apiRequest } from '../services/api.js';
import {
  calculateNights,
  formatCurrency,
  formatDateDisplay,
  getNextDayISO,
  getTodayISO
} from '../utils/format.js';

export default function CustomerPortalPage() {
  const { customer, customerToken, loginCustomer, logoutCustomer } = useAuth();

  // Auth form state
  const [authMode, setAuthMode] = useState('login');
  const [authForm, setAuthForm] = useState({
    name: '',
    email: '',
    password: '',
    confirm_password: ''
  });
  const [showPass, setShowPass] = useState({ login: false, reg: false, regConfirm: false });

  // Dashboard state
  const [rooms, setRooms] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState(null);

  // Booking form state
  const today = getTodayISO();
  const [bookingForm, setBookingForm] = useState({
    room_id: '',
    check_in: today,
    check_out: getNextDayISO(today)
  });

  // Payment modal state
  const [payModal, setPayModal] = useState(null);
  const [paymentMode, setPaymentMode] = useState('UPI');

  const fetchCustomerData = useCallback(async () => {
    if (!customerToken) return;
    setLoading(true);
    try {
      const [roomsRes, resRes] = await Promise.all([
        apiRequest('/api/rooms?status=available'),
        apiRequest('/api/reservations', { token: customerToken })
      ]);
      setRooms(roomsRes.rooms || []);
      setReservations(resRes.reservations || []);
    } catch (err) {
      if (err.status === 401) {
        logoutCustomer();
      } else {
        setAlert({ type: 'danger', text: err.message });
      }
    } finally {
      setLoading(false);
    }
  }, [customerToken, logoutCustomer]);

  useEffect(() => {
    fetchCustomerData();
  }, [fetchCustomerData]);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAlert(null);
    try {
      if (authMode === 'register') {
        const res = await apiRequest('/api/auth/register', {
          method: 'POST',
          body: authForm
        });
        setAlert({ type: 'success', text: res.message });
        setAuthMode('login');
        setAuthForm((prev) => ({ ...prev, password: '', confirm_password: '' }));
      } else {
        const res = await apiRequest('/api/auth/login', {
          method: 'POST',
          body: { email: authForm.email, password: authForm.password, role: 'customer' }
        });
        loginCustomer(res.token, res.user);
        setAlert(null);
      }
    } catch (err) {
      setAlert({ type: 'danger', text: err.message });
    }
  };

  const handleCheckInChange = (newIn) => {
    setBookingForm((prev) => {
      const nextOut = prev.check_out <= newIn ? getNextDayISO(newIn) : prev.check_out;
      return { ...prev, check_in: newIn, check_out: nextOut };
    });
  };

  const handleBookSubmit = async (e) => {
    e.preventDefault();
    setAlert(null);
    try {
      const res = await apiRequest('/api/reservations', {
        method: 'POST',
        token: customerToken,
        body: {
          room_id: Number(bookingForm.room_id),
          check_in: bookingForm.check_in,
          check_out: bookingForm.check_out
        }
      });
      setAlert({ type: 'success', text: res.message });
      setBookingForm((prev) => ({ ...prev, room_id: '' }));
      await fetchCustomerData();
    } catch (err) {
      setAlert({ type: 'danger', text: err.message });
    }
  };

  const handleCancelReservation = async (resItem) => {
    if (!window.confirm(`Cancel this reservation for Room ${resItem.room_number}?`)) return;
    setAlert(null);
    try {
      const res = await apiRequest(`/api/reservations/${resItem.id}`, {
        method: 'DELETE',
        token: customerToken
      });
      setAlert({ type: 'warning', text: res.message });
      await fetchCustomerData();
    } catch (err) {
      setAlert({ type: 'danger', text: err.message });
    }
  };

  const handlePaymentSubmit = async (e) => {
    e.preventDefault();
    if (!payModal) return;
    setAlert(null);
    try {
      const res = await apiRequest('/api/billing/pay', {
        method: 'POST',
        token: customerToken,
        body: {
          reservation_id: payModal.id,
          payment_mode: paymentMode
        }
      });
      setAlert({ type: 'success', text: res.message });
      setPayModal(null);
      await fetchCustomerData();
    } catch (err) {
      setAlert({ type: 'danger', text: err.message });
    }
  };

  const selectedRoom = rooms.find((r) => String(r.id) === String(bookingForm.room_id));
  const estimatedNights = calculateNights(bookingForm.check_in, bookingForm.check_out);
  const estimatedTotal = selectedRoom ? Number(selectedRoom.price) * estimatedNights : 0;

  if (!customer || !customerToken) {
    return (
      <div className="customer-shell page-shell">
        <header className="customer-top-navbar">
          <Link to="/" className="brand-logo-text">
            <span>🏨</span> PARADISE HOTEL &amp; RESORT
          </Link>
          <div className="d-flex align-items-center gap-2">
            <Link
              to="/"
              className="btn btn-outline-light btn-sm rounded-pill px-3"
              style={{ color: 'var(--text-primary)', borderColor: 'var(--border-color)' }}
            >
              ← Back to Home
            </Link>
            <ThemeToggleButton showLabel={false} />
          </div>
        </header>

        <main className="customer-main-content d-flex align-items-center justify-content-center">
          <div className="auth-card-box">
            {alert && (
              <div className={`alert alert-${alert.type} text-center py-2 px-3 small`}>
                {alert.text}
              </div>
            )}

            {authMode === 'register' ? (
              <>
                <h2 className="text-center fw-bold mb-1" style={{ fontFamily: 'Cinzel, serif' }}>
                  Create Your Account
                </h2>
                <p className="text-center text-muted small mb-4">
                  Join us to experience luxury and comfort.
                </p>

                <form onSubmit={handleAuthSubmit}>
                  <div className="mb-3">
                    <label className="form-label-custom">Full Name</label>
                    <div className="input-group-custom">
                      <span className="input-group-icon">👤</span>
                      <input
                        type="text"
                        className="form-control-custom"
                        placeholder="e.g. Rohan Sharma"
                        value={authForm.name}
                        onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                        required
                        autoFocus
                      />
                    </div>
                  </div>

                  <div className="mb-3">
                    <label className="form-label-custom">Email Address</label>
                    <div className="input-group-custom">
                      <span className="input-group-icon">✉️</span>
                      <input
                        type="email"
                        className="form-control-custom"
                        placeholder="rohan@example.com"
                        value={authForm.email}
                        onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                        required
                      />
                    </div>
                  </div>

                  <div className="mb-3">
                    <label className="form-label-custom">Password</label>
                    <div className="input-group-custom">
                      <span className="input-group-icon">🔒</span>
                      <input
                        type={showPass.reg ? 'text' : 'password'}
                        className="form-control-custom"
                        placeholder="••••••••••••"
                        value={authForm.password}
                        onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                        required
                      />
                      <button
                        type="button"
                        className="btn btn-sm text-muted"
                        onClick={() => setShowPass((s) => ({ ...s, reg: !s.reg }))}
                      >
                        <i className={`bi ${showPass.reg ? 'bi-eye-slash' : 'bi-eye'}`}></i>
                      </button>
                    </div>
                  </div>

                  <div className="mb-3">
                    <label className="form-label-custom">Confirm Password</label>
                    <div className="input-group-custom">
                      <span className="input-group-icon">🔒</span>
                      <input
                        type={showPass.regConfirm ? 'text' : 'password'}
                        className="form-control-custom"
                        placeholder="••••••••••••"
                        value={authForm.confirm_password}
                        onChange={(e) =>
                          setAuthForm({ ...authForm, confirm_password: e.target.value })
                        }
                        required
                      />
                      <button
                        type="button"
                        className="btn btn-sm text-muted"
                        onClick={() => setShowPass((s) => ({ ...s, regConfirm: !s.regConfirm }))}
                      >
                        <i className={`bi ${showPass.regConfirm ? 'bi-eye-slash' : 'bi-eye'}`}></i>
                      </button>
                    </div>
                  </div>

                  <button type="submit" className="btn-auth-primary">
                    Register
                  </button>

                  <div className="text-center mt-3 small text-muted">
                    Already have an account?{' '}
                    <button
                      type="button"
                      className="btn btn-link p-0 text-warning fw-semibold text-decoration-none"
                      onClick={() => {
                        setAlert(null);
                        setAuthMode('login');
                      }}
                    >
                      Log in
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <>
                <h2 className="text-center fw-bold mb-1" style={{ fontFamily: 'Cinzel, serif' }}>
                  Customer Login
                </h2>
                <p className="text-center text-muted small mb-4">
                  Welcome back! Access your reservations and stays.
                </p>

                <form onSubmit={handleAuthSubmit}>
                  <div className="mb-3">
                    <label className="form-label-custom">Email Address</label>
                    <div className="input-group-custom">
                      <span className="input-group-icon">✉️</span>
                      <input
                        type="email"
                        className="form-control-custom"
                        placeholder="rohan@example.com"
                        value={authForm.email}
                        onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                        required
                        autoFocus
                      />
                    </div>
                  </div>

                  <div className="mb-3">
                    <label className="form-label-custom">Password</label>
                    <div className="input-group-custom">
                      <span className="input-group-icon">🔒</span>
                      <input
                        type={showPass.login ? 'text' : 'password'}
                        className="form-control-custom"
                        placeholder="••••••••••••"
                        value={authForm.password}
                        onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                        required
                      />
                      <button
                        type="button"
                        className="btn btn-sm text-muted"
                        onClick={() => setShowPass((s) => ({ ...s, login: !s.login }))}
                      >
                        <i className={`bi ${showPass.login ? 'bi-eye-slash' : 'bi-eye'}`}></i>
                      </button>
                    </div>
                  </div>

                  <button type="submit" className="btn-auth-primary">
                    Log In
                  </button>

                  <div className="text-center mt-3 small text-muted">
                    Don&apos;t have an account?{' '}
                    <button
                      type="button"
                      className="btn btn-link p-0 text-warning fw-semibold text-decoration-none"
                      onClick={() => {
                        setAlert(null);
                        setAuthMode('register');
                      }}
                    >
                      Sign up
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </main>

        <footer className="footer-accent">
          &copy; {new Date().getFullYear()} Paradise Hotel &amp; Resort. All rights reserved.
        </footer>
      </div>
    );
  }

  return (
    <div className="customer-shell page-shell">
      <header className="customer-top-navbar">
        <Link to="/" className="brand-logo-text">
          <span>🏨</span> PARADISE HOTEL
        </Link>

        <div className="d-flex align-items-center gap-3 flex-wrap">
          <ThemeToggleButton className="me-1" showLabel={false} />

          <span className="d-flex align-items-center gap-2 fw-semibold">
            <span>👤</span> Welcome, <strong>{customer.name.toUpperCase()}</strong>
          </span>

          <button type="button" className="btn-logout-custom" onClick={logoutCustomer}>
            [Logout]
          </button>
        </div>
      </header>

      <main className="customer-main-content">
        {alert && (
          <div className={`alert alert-${alert.type} alert-dismissible fade show border-0`}>
            {alert.text}
            <button type="button" className="btn-close" onClick={() => setAlert(null)} />
          </div>
        )}

        {/* [+] NEW BOOKING CARD */}
        <section className="cust-section-card">
          <div className="cust-section-header">[+] NEW BOOKING</div>

          <form onSubmit={handleBookSubmit}>
            <div className="row g-4 align-items-center mb-4">
              <div className="col-lg-4 col-md-12">
                <label className="form-label-custom">Room Category</label>
                <select
                  className="form-select-custom"
                  value={bookingForm.room_id}
                  onChange={(e) => setBookingForm({ ...bookingForm, room_id: e.target.value })}
                  required
                >
                  <option value="">Select Category ▾</option>
                  {rooms.map((room) => (
                    <option key={room.id} value={room.id}>
                      Room {room.room_number} — {room.category_label} ({formatCurrency(room.price)}
                      /night)
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-lg-4 col-md-6">
                <label className="form-label-custom">Check-In</label>
                <input
                  type="date"
                  className="form-input-custom"
                  min={today}
                  value={bookingForm.check_in}
                  onChange={(e) => handleCheckInChange(e.target.value)}
                  required
                />
              </div>

              <div className="col-lg-4 col-md-6">
                <label className="form-label-custom">Check-Out</label>
                <input
                  type="date"
                  className="form-input-custom"
                  min={bookingForm.check_in || today}
                  value={bookingForm.check_out}
                  onChange={(e) => setBookingForm({ ...bookingForm, check_out: e.target.value })}
                  required
                />
              </div>
            </div>

            {selectedRoom && (
              <div
                className="p-3 mb-4 rounded-3"
                style={{
                  background: 'rgba(212, 175, 55, 0.08)',
                  border: '1px dashed rgba(212, 175, 55, 0.4)'
                }}
              >
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                  <div>
                    <span className="text-muted small">Stay Duration:</span>
                    <strong className="ms-1">
                      {estimatedNights === 1 ? '1 night' : `${estimatedNights} nights`}
                    </strong>
                    <span className="text-muted small ms-2">
                      (Rate: {formatCurrency(selectedRoom.price)}/night)
                    </span>
                  </div>
                  <div className="fs-5">
                    <span className="text-muted small">Total Amount:</span>
                    <strong className="text-warning ms-1">{formatCurrency(estimatedTotal)}</strong>
                  </div>
                </div>
              </div>
            )}

            <div className="text-end">
              <button type="submit" className="btn-book-room-cta">
                <span>Book Room ➔</span>
              </button>
            </div>
          </form>
        </section>

        {/* YOUR RESERVATIONS CARD */}
        <section className="cust-section-card">
          <div className="cust-section-header d-flex justify-content-between align-items-center">
            <span>📋 YOUR RESERVATIONS</span>
            {loading && <small className="text-muted fs-6">Syncing...</small>}
          </div>

          <div className="reservations-table-wrapper">
            <table className="res-table">
              <thead>
                <tr>
                  <th>Room</th>
                  <th>Check-In</th>
                  <th>Check-Out</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {reservations.length > 0 ? (
                  reservations.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <div className="d-flex align-items-center gap-2">
                          <strong>{row.room_number}</strong>
                          <span
                            className={`badge ${row.is_ac ? 'badge-ac' : 'badge-nonac'} rounded-pill px-2`}
                            style={{ fontSize: '0.72rem', letterSpacing: '0.3px' }}
                          >
                            {row.room_type}
                          </span>
                        </div>
                      </td>
                      <td>{formatDateDisplay(row.check_in)}</td>
                      <td>{formatDateDisplay(row.check_out)}</td>
                      <td>
                        <div className="fw-bold text-warning">{formatCurrency(row.total)}</div>
                        <small className="text-muted">
                          {row.nights === 1 ? '1 night' : `${row.nights} nights`}
                        </small>
                      </td>
                      <td>
                        {row.paid ? (
                          <span className="badge-status-paid">[🟢 Paid]</span>
                        ) : (
                          <span className="badge-status-due">[🟠 Due ]</span>
                        )}
                      </td>
                      <td>
                        {row.paid ? (
                          <Link to={`/review/${row.id}`} className="btn-table-review">
                            {row.reviewed ? '[Reviewed ✓]' : '[Review]'}
                          </Link>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="btn-table-pay"
                              onClick={() => {
                                setPaymentMode('UPI');
                                setPayModal(row);
                              }}
                            >
                              [Pay Now]
                            </button>
                            <button
                              type="button"
                              className="btn-table-cancel"
                              title="Cancel Reservation"
                              onClick={() => handleCancelReservation(row)}
                            >
                              [x]
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="6" className="text-center py-4 text-muted">
                      No reservations recorded yet. Book your room above!
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <footer className="footer-accent">
        &copy; {new Date().getFullYear()} Paradise Hotel &amp; Resort. All rights reserved.
      </footer>

      {/* PAYMENT MODAL */}
      {payModal && (
        <div className="modal-backdrop-custom" onClick={() => setPayModal(null)}>
          <div className="modal-card-luxury" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-luxury">
              <div
                className="text-center fw-bold mb-1"
                style={{
                  fontFamily: 'Cinzel, serif',
                  fontSize: '0.95rem',
                  letterSpacing: '2px',
                  color: 'var(--gold)'
                }}
              >
                --- PAYMENT MODAL (POP-UP) ---
              </div>
              <div className="d-flex justify-content-between align-items-center">
                <h5 className="fw-bold mb-0">Complete Your Payment</h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setPayModal(null)}
                  aria-label="Close"
                />
              </div>
              <div
                className="d-flex justify-content-between align-items-center pt-2 mt-2"
                style={{ borderTop: '1px solid var(--border-subtle)' }}
              >
                <span>Reservation: Room {payModal.room_number}</span>
                <span className="fw-bold text-warning">
                  Total: {formatCurrency(payModal.total)}
                </span>
              </div>
            </div>

            <form onSubmit={handlePaymentSubmit}>
              <div className="p-4">
                <label className="form-label-custom mb-2">Select Payment Method:</label>
                <div className="d-flex flex-wrap gap-4 mb-3">
                  {['Credit Card', 'UPI', 'Cash at Reception'].map((mode) => (
                    <div className="form-check" key={mode}>
                      <input
                        className="form-check-input"
                        type="radio"
                        name="payment_mode"
                        id={`pay-${mode}`}
                        checked={paymentMode === mode}
                        onChange={() => setPaymentMode(mode)}
                      />
                      <label className="form-check-label" htmlFor={`pay-${mode}`}>
                        {mode}
                      </label>
                    </div>
                  ))}
                </div>

                {paymentMode === 'UPI' && (
                  <div className="p-3 rounded-4 border text-center" style={{ borderColor: 'var(--border-color)' }}>
                    <div className="fw-semibold mb-1">📱 Scan to Pay via UPI</div>
                    <QrCodeCard />
                    <span
                      className="d-inline-block px-3 py-1 rounded-pill small fw-semibold"
                      style={{
                        background: 'rgba(212, 175, 55, 0.12)',
                        border: '1px solid rgba(212, 175, 55, 0.35)',
                        color: 'var(--gold)'
                      }}
                    >
                      UPI ID: <code>hotelparadise@sbi</code>
                    </span>
                  </div>
                )}

                {paymentMode === 'Credit Card' && (
                  <div className="p-3 rounded-4 border text-start" style={{ borderColor: 'var(--border-color)' }}>
                    <div className="fw-semibold mb-3 text-center">💳 Credit / Debit Card Payment</div>
                    <div className="mb-2">
                      <label className="small text-muted">Card Number</label>
                      <input
                        type="text"
                        className="form-input-custom py-2"
                        placeholder="4532 •••• •••• 8890"
                        maxLength={19}
                      />
                    </div>
                    <div className="row g-2">
                      <div className="col-6">
                        <label className="small text-muted">Expiry</label>
                        <input
                          type="text"
                          className="form-input-custom py-2"
                          placeholder="MM/YY"
                          maxLength={5}
                        />
                      </div>
                      <div className="col-6">
                        <label className="small text-muted">CVV</label>
                        <input
                          type="password"
                          className="form-input-custom py-2"
                          placeholder="•••"
                          maxLength={3}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {paymentMode === 'Cash at Reception' && (
                  <div className="p-3 rounded-4 border text-center" style={{ borderColor: 'var(--border-color)' }}>
                    <div className="fw-semibold mb-2">💵 Pay Cash at Reception</div>
                    <p className="small text-muted mb-0">
                      You can pay directly in cash at the hotel front desk during your check-in.
                      Your reservation is reserved.
                    </p>
                  </div>
                )}
              </div>

              <div className="d-flex justify-content-between align-items-center p-4 pt-0">
                <button
                  type="button"
                  className="btn btn-secondary px-4 rounded-pill"
                  onClick={() => setPayModal(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-book-room-cta px-4">
                  Confirm Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
