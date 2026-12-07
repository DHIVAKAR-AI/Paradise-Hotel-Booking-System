import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ThemeToggleButton from '../components/ThemeToggleButton.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { apiRequest } from '../services/api.js';
import {
  calculateNights,
  formatCurrency,
  formatDateDisplay,
  getNextDayISO,
  getTodayISO
} from '../utils/format.js';

export default function AdminPanelPage() {
  const { admin, adminToken, loginAdmin, logoutAdmin } = useAuth();

  // Login state
  const [loginEmail, setLoginEmail] = useState(
    () => localStorage.getItem('admin_remember_email') || 'admin@hotel.com'
  );
  const [loginPassword, setLoginPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(
    () => Boolean(localStorage.getItem('admin_remember_email'))
  );
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [showForgotModal, setShowForgotModal] = useState(false);

  // Dashboard state
  const [dashboard, setDashboard] = useState({
    kpis: { roomsBooked: 0, availableRooms: 0, totalRevenue: 0, todayRevenue: 0 },
    activeBookings: [],
    availableRooms: [],
    billingReports: []
  });
  const [alert, setAlert] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [roomFilter, setRoomFilter] = useState('all');
  const [showAllRooms, setShowAllRooms] = useState(false);
  const [activeNav, setActiveNav] = useState('overview');

  // Modals
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [dbHealth, setDbHealth] = useState('PostgreSQL Connected');

  const today = getTodayISO();
  const [walkInForm, setWalkInForm] = useState({
    customer_name: '',
    customer_phone: '',
    check_in: today,
    check_out: getNextDayISO(today),
    room_id: '',
    payment_status: 'pending'
  });

  const fetchDashboard = useCallback(async () => {
    if (!adminToken) return;
    try {
      const data = await apiRequest('/api/admin/dashboard', { token: adminToken });
      setDashboard(data);
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logoutAdmin();
      } else {
        setAlert({ type: 'danger', text: err.message });
      }
    }
  }, [adminToken, logoutAdmin]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const handleOpenSettings = async () => {
    setShowSettingsModal(true);
    try {
      const health = await apiRequest('/api/health');
      setDbHealth(health.database || 'PostgreSQL Connected');
    } catch {
      setDbHealth('PostgreSQL Disconnected');
    }
  };

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    try {
      const res = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: { email: loginEmail, password: loginPassword, role: 'admin' }
      });
      if (rememberMe) {
        localStorage.setItem('admin_remember_email', loginEmail);
      } else {
        localStorage.removeItem('admin_remember_email');
      }
      loginAdmin(res.token, res.user);
    } catch (err) {
      setLoginError(err.message);
    }
  };

  const openBookingModal = (roomId = '') => {
    const start = getTodayISO();
    setWalkInForm({
      customer_name: '',
      customer_phone: '',
      check_in: start,
      check_out: getNextDayISO(start),
      room_id: roomId ? String(roomId) : '',
      payment_status: 'pending'
    });
    setShowBookingModal(true);
  };

  const handleWalkInCheckInChange = (newIn) => {
    setWalkInForm((prev) => ({
      ...prev,
      check_in: newIn,
      check_out: prev.check_out <= newIn ? getNextDayISO(newIn) : prev.check_out
    }));
  };

  const handleWalkInSubmit = async (e) => {
    e.preventDefault();
    setAlert(null);
    try {
      const res = await apiRequest('/api/admin/bookings', {
        method: 'POST',
        token: adminToken,
        body: {
          ...walkInForm,
          room_id: Number(walkInForm.room_id)
        }
      });
      setAlert({ type: 'success', text: res.message });
      setShowBookingModal(false);
      await fetchDashboard();
    } catch (err) {
      setAlert({ type: 'danger', text: err.message });
    }
  };

  const handleCheckOut = async (booking) => {
    if (!window.confirm(`Check out ${booking.customer_name} from Room ${booking.room_number}?`)) {
      return;
    }
    setAlert(null);
    try {
      const res = await apiRequest(`/api/admin/checkout/${booking.id}`, {
        method: 'POST',
        token: adminToken
      });
      setAlert({ type: 'info', text: res.message });
      await fetchDashboard();
    } catch (err) {
      setAlert({ type: 'danger', text: err.message });
    }
  };

  if (!admin || !adminToken) {
    return (
      <div className="admin-login-shell page-shell">
        <header className="d-flex justify-content-between align-items-center p-4">
          <Link to="/" className="back-link">
            <span>←</span> Back to Public Site
          </Link>
          <ThemeToggleButton />
        </header>

        <main className="d-flex align-items-center justify-content-center p-3 flex-grow-1">
          <div className="portal-card text-center">
            <div className="shield-badge">
              <i className="bi bi-shield-lock-fill"></i>
            </div>

            <h2 className="portal-title">SECURE ADMIN PORTAL</h2>

            {loginError && (
              <div
                className="alert alert-danger text-start py-2 px-3 small border-0 mb-3"
                style={{ background: 'rgba(220, 53, 69, 0.25)', color: '#ff8b94' }}
              >
                <i className="bi bi-exclamation-triangle-fill me-2"></i>
                {loginError}
              </div>
            )}

            <form onSubmit={handleAdminLogin}>
              <div className="mb-3 text-start">
                <label className="form-label-custom">Admin Email</label>
                <div className="input-group-custom">
                  <span className="input-group-icon">✉️</span>
                  <input
                    type="email"
                    className="form-control-custom"
                    placeholder="admin@hotel.com"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    required
                    autoFocus
                  />
                </div>
              </div>

              <div className="mb-3 text-start">
                <label className="form-label-custom">Password</label>
                <div className="input-group-custom">
                  <span className="input-group-icon">🔒</span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    className="form-control-custom"
                    placeholder="••••••••••••••••"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="btn btn-sm text-muted px-3"
                    onClick={() => setShowPassword((s) => !s)}
                  >
                    <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`}></i>
                  </button>
                </div>
              </div>

              <div className="d-flex justify-content-between align-items-center mb-4">
                <div className="form-check">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id="rememberMe"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                  />
                  <label className="form-check-label small" htmlFor="rememberMe">
                    Remember me
                  </label>
                </div>
                <button
                  type="button"
                  className="btn btn-link p-0 small text-muted text-decoration-none"
                  onClick={() => setShowForgotModal(true)}
                >
                  Forgot Access?
                </button>
              </div>

              <button type="submit" className="btn-access-dashboard">
                Access Dashboard
              </button>

              <div className="mt-3 small text-muted">🔒 Restricted Access Only</div>
            </form>
          </div>
        </main>

        <footer className="footer-accent">
          &copy; {new Date().getFullYear()} Hotel Paradise. All rights reserved.
        </footer>

        {showForgotModal && (
          <div className="modal-backdrop-custom" onClick={() => setShowForgotModal(false)}>
            <div className="modal-card-luxury p-4" onClick={(e) => e.stopPropagation()}>
              <div className="d-flex justify-content-between align-items-center mb-2">
                <h5 className="mb-0" style={{ fontFamily: 'Cinzel, serif', color: 'var(--gold)' }}>
                  Admin Access Assistance
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setShowForgotModal(false)}
                />
              </div>
              <p className="text-secondary small mb-3">
                Admin credentials are centrally managed by Hotel Operations.
              </p>
              <div
                className="p-3 rounded mb-3"
                style={{
                  background: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid var(--border-color)'
                }}
              >
                <div className="small text-muted mb-1">Default System Credentials:</div>
                <div>
                  <strong>Email:</strong> <code>admin@hotel.com</code>
                </div>
                <div>
                  <strong>Password:</strong> <code>admin123</code>
                </div>
              </div>
              <div className="text-end">
                <button
                  type="button"
                  className="btn btn-sm btn-secondary"
                  onClick={() => setShowForgotModal(false)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  const queryText = searchTerm.toLowerCase().trim();
  const filteredBookings = dashboard.activeBookings.filter((b) => {
    if (!queryText) return true;
    return `${b.customer_name} ${b.room_number} ${b.room_type}`.toLowerCase().includes(queryText);
  });

  const filteredRooms = dashboard.availableRooms.filter((r) => {
    const matchesCategory =
      roomFilter === 'all' ||
      (roomFilter === 'ac' && r.is_ac) ||
      (roomFilter === 'non-ac' && !r.is_ac);
    const matchesSearch =
      !queryText || `room ${r.room_number} ${r.room_type}`.toLowerCase().includes(queryText);
    return matchesCategory && matchesSearch;
  });

  const visibleRooms =
    showAllRooms || queryText || roomFilter !== 'all' ? filteredRooms : filteredRooms.slice(0, 12);

  const totalRev = dashboard.kpis.totalRevenue;
  const formattedRev =
    totalRev >= 1000 ? `₹${(totalRev / 1000).toFixed(1)}K` : formatCurrency(totalRev);

  const selectedModalRoom = dashboard.availableRooms.find(
    (r) => String(r.id) === String(walkInForm.room_id)
  );
  const modalNights = calculateNights(walkInForm.check_in, walkInForm.check_out);
  const modalTotal = selectedModalRoom ? Number(selectedModalRoom.price) * modalNights : 0;

  return (
    <div className="page-shell">
      <header className="admin-header">
        <Link to="/admin" className="admin-brand">
          <span>🏨</span> HOTEL ADMIN PANEL
        </Link>

        <div className="search-box-wrapper">
          <i className="bi bi-search search-icon"></i>
          <input
            type="text"
            className="search-input"
            placeholder="Search guests/rooms..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="d-flex align-items-center gap-2">
          <ThemeToggleButton className="me-1" showLabel={false} />

          <button
            type="button"
            className="btn-new-booking-cta"
            onClick={() => openBookingModal()}
          >
            <i className="bi bi-plus-lg"></i>
            <span>New Booking</span>
          </button>

          <div className="position-relative">
            <button
              type="button"
              className="admin-profile-pill"
              onClick={() => setShowProfileMenu((v) => !v)}
            >
              <span>👤</span> {admin.name} ▾
            </button>
            {showProfileMenu && (
              <div
                className="position-absolute end-0 mt-2 p-2 rounded-3 shadow"
                style={{
                  minWidth: '210px',
                  background: 'var(--modal-bg)',
                  border: '1px solid var(--border-color)',
                  zIndex: 1050
                }}
              >
                <div className="px-3 py-1 small text-muted">{admin.email}</div>
                <Link
                  to="/"
                  className="d-block px-3 py-2 small text-decoration-none"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <i className="bi bi-house me-2"></i> Public Site
                </Link>
                <hr className="my-1" style={{ borderColor: 'var(--border-color)' }} />
                <button
                  type="button"
                  className="btn btn-link text-danger text-decoration-none small w-100 text-start px-3 py-1"
                  onClick={logoutAdmin}
                >
                  <i className="bi bi-box-arrow-right me-2"></i> Logout
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="admin-layout">
        <aside className="admin-sidebar">
          <div>
            <div className="sidebar-title">NAVIGATION</div>
            <ul className="nav-menu">
              {[
                { id: 'overview', label: 'Overview', icon: '📊', href: '#overview' },
                { id: 'activeBookings', label: 'Bookings', icon: '🛏️', href: '#activeBookings' },
                { id: 'availableRooms', label: 'Rooms', icon: '🚪', href: '#availableRooms' },
                { id: 'billingReports', label: 'Reports', icon: '📑', href: '#billingReports' }
              ].map((item) => (
                <li key={item.id}>
                  <a
                    href={item.href}
                    className={`nav-link-custom ${activeNav === item.id ? 'active' : ''}`}
                    onClick={() => setActiveNav(item.id)}
                  >
                    <span>{item.icon}</span> {item.label}
                  </a>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  className="nav-link-custom"
                  onClick={handleOpenSettings}
                >
                  <span>⚙️</span> Settings
                </button>
              </li>
            </ul>
          </div>

          <div className="pt-3 border-top" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="small text-muted mb-2">Hotel Paradise v2.4</div>
            <button
              type="button"
              className="btn btn-link p-0 small text-danger text-decoration-none"
              onClick={logoutAdmin}
            >
              <i className="bi bi-box-arrow-left me-1"></i> Sign Out
            </button>
          </div>
        </aside>

        <main className="admin-content">
          {alert && (
            <div className={`alert alert-${alert.type} alert-dismissible fade show border-0`}>
              {alert.text}
              <button type="button" className="btn-close" onClick={() => setAlert(null)} />
            </div>
          )}

          {/* KPI SUMMARY */}
          <div id="overview" className="kpi-row">
            <div className="kpi-card">
              <div>
                <div className="kpi-title">🔴 Rooms Booked</div>
                <div className="kpi-value">{dashboard.kpis.roomsBooked}</div>
              </div>
              <div style={{ fontSize: '2rem' }}>🛏️</div>
            </div>

            <div className="kpi-card">
              <div>
                <div className="kpi-title">🟢 Available Rooms</div>
                <div className="kpi-value text-success">{dashboard.kpis.availableRooms}</div>
              </div>
              <div style={{ fontSize: '2rem' }}>🚪</div>
            </div>

            <div className="kpi-card">
              <div>
                <div className="kpi-title">📈 Total Revenue</div>
                <div className="kpi-value text-warning">{formattedRev}</div>
              </div>
              <div style={{ fontSize: '2rem' }}>💰</div>
            </div>
          </div>

          {/* ACTIVE BOOKINGS */}
          <section id="activeBookings" className="section-box">
            <div className="section-label">
              <span>
                <i className="bi bi-calendar2-check me-2"></i> ACTIVE BOOKINGS
              </span>
              <span className="badge rounded-pill bg-danger">
                {dashboard.kpis.roomsBooked} Active
              </span>
            </div>

            <div className="bookings-table-wrapper">
              <table className="bookings-table">
                <thead>
                  <tr>
                    <th>Customer Name</th>
                    <th>Room</th>
                    <th>Check-in</th>
                    <th>Check-out</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBookings.length > 0 ? (
                    filteredBookings.map((row) => (
                      <tr key={row.id}>
                        <td>
                          <div className="fw-semibold">{row.customer_name}</div>
                          <small className="text-muted">
                            Res #{row.id} &bull; {formatCurrency(row.total)} (
                            {row.nights === 1 ? '1 night' : `${row.nights} nights`})
                          </small>
                        </td>
                        <td>
                          <div className="d-flex align-items-center gap-2">
                            <strong>Room {row.room_number}</strong>
                            <span
                              className={`badge ${row.is_ac ? 'badge-ac' : 'badge-nonac'} rounded-pill px-2`}
                              style={{ fontSize: '0.72rem', letterSpacing: '0.3px' }}
                            >
                              {row.room_type}
                            </span>
                          </div>
                        </td>
                        <td>{formatDateDisplay(row.check_in, true)}</td>
                        <td>{formatDateDisplay(row.check_out, true)}</td>
                        <td>
                          <button
                            type="button"
                            className="btn-checkout"
                            onClick={() => handleCheckOut(row)}
                          >
                            <i className="bi bi-box-arrow-right"></i> Check Out
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="5" className="text-center py-4 text-muted">
                        No active bookings found. Click <strong>[+] New Booking</strong> to add a
                        reservation.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* AVAILABLE ROOMS */}
          <section id="availableRooms" className="section-box">
            <div className="section-label flex-wrap gap-2">
              <span>
                <i className="bi bi-door-open me-2"></i> AVAILABLE ROOMS
              </span>
              <div className="filter-tabs">
                {[
                  { key: 'all', label: 'All' },
                  { key: 'ac', label: 'AC' },
                  { key: 'non-ac', label: 'Non-AC' }
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    className={`filter-btn ${roomFilter === tab.key ? 'active' : ''}`}
                    onClick={() => setRoomFilter(tab.key)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rooms-grid">
              {visibleRooms.map((room) => (
                <div className="room-card-box" key={room.id}>
                  <div className="room-number-tag">Room {room.room_number}</div>
                  <span className={`room-type-badge ${room.is_ac ? 'badge-ac' : 'badge-nonac'}`}>
                    {room.admin_label}
                  </span>
                  <div className="room-price-tag">
                    Price:{' '}
                    {room.price >= 1000 ? `₹${room.price / 1000}K` : formatCurrency(room.price)}
                  </div>
                  <button
                    type="button"
                    className="btn-room-book"
                    onClick={() => openBookingModal(room.id)}
                  >
                    [ Book ]
                  </button>
                </div>
              ))}
            </div>

            {filteredRooms.length > 12 && !queryText && roomFilter === 'all' && (
              <div className="text-end mt-3">
                <button
                  type="button"
                  className="btn btn-sm btn-link text-decoration-none fw-semibold"
                  style={{ color: 'var(--gold)' }}
                  onClick={() => setShowAllRooms((v) => !v)}
                >
                  {showAllRooms
                    ? 'Show Less Rooms <'
                    : `View All Rooms (${filteredRooms.length}) >`}
                </button>
              </div>
            )}
          </section>

          {/* BILLING REPORTS OVERVIEW */}
          <section id="billingReports" className="section-box">
            <div className="section-label">
              <span>
                <i className="bi bi-file-earmark-text me-2"></i> BILLING REPORTS OVERVIEW
              </span>
              <span className="small text-muted">Latest Transactions</span>
            </div>

            <div>
              {dashboard.billingReports.length > 0 ? (
                dashboard.billingReports.map((b) => (
                  <div className="billing-item" key={b.id}>
                    <span className="text-warning">•</span>
                    <span>
                      Reservation #{b.reservation_id}:{' '}
                      <strong>{formatCurrency(b.total_amount)}</strong> ({b.payment_mode})
                    </span>
                    <small className="ms-auto text-muted">{b.billing_date}</small>
                  </div>
                ))
              ) : (
                <p className="text-muted small">No billing records generated yet.</p>
              )}
            </div>

            <div className="billing-total-banner">
              <div>
                <i className="bi bi-cash-stack me-2"></i>
                <span>
                  Total Amount Received Today:{' '}
                  <strong>{formatCurrency(dashboard.kpis.todayRevenue)}</strong>
                </span>
              </div>
              <small className="text-muted">
                Lifetime: <strong>{formatCurrency(dashboard.kpis.totalRevenue)}</strong>
              </small>
            </div>
          </section>
        </main>
      </div>

      {/* ADMIN BOOKING MODAL */}
      {showBookingModal && (
        <div className="modal-backdrop-custom" onClick={() => setShowBookingModal(false)}>
          <div className="modal-card-luxury" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-luxury text-center">
              <h5
                className="mb-0"
                style={{
                  fontFamily: 'Cinzel, serif',
                  color: 'var(--gold)',
                  letterSpacing: '2px'
                }}
              >
                --- ADMIN BOOKING PORTAL ---
              </h5>
              <div className="small text-secondary mt-1">
                Book Room for Walk-in / Phone Customer
              </div>
              <button
                type="button"
                className="btn-close position-absolute top-0 end-0 m-3"
                onClick={() => setShowBookingModal(false)}
              />
            </div>

            <form onSubmit={handleWalkInSubmit} className="p-4">
              <div className="mb-3">
                <label className="form-label-custom">Customer Name:</label>
                <div className="input-group-custom">
                  <span className="input-group-icon">👤</span>
                  <input
                    type="text"
                    className="form-control-custom"
                    placeholder="e.g. Rajesh Kumar"
                    value={walkInForm.customer_name}
                    onChange={(e) =>
                      setWalkInForm({ ...walkInForm, customer_name: e.target.value })
                    }
                    required
                  />
                </div>
              </div>

              <div className="mb-3">
                <label className="form-label-custom">Phone Number:</label>
                <div className="input-group-custom">
                  <span className="input-group-icon">📞</span>
                  <input
                    type="tel"
                    className="form-control-custom"
                    placeholder="+91 98765 43210"
                    value={walkInForm.customer_phone}
                    onChange={(e) =>
                      setWalkInForm({ ...walkInForm, customer_phone: e.target.value })
                    }
                    required
                  />
                </div>
              </div>

              <div className="row g-2 mb-3">
                <div className="col-6">
                  <label className="form-label-custom">Check-In Date:</label>
                  <input
                    type="date"
                    className="form-input-custom"
                    min={today}
                    value={walkInForm.check_in}
                    onChange={(e) => handleWalkInCheckInChange(e.target.value)}
                    required
                  />
                </div>
                <div className="col-6">
                  <label className="form-label-custom">Check-Out Date:</label>
                  <input
                    type="date"
                    className="form-input-custom"
                    min={walkInForm.check_in || today}
                    value={walkInForm.check_out}
                    onChange={(e) => setWalkInForm({ ...walkInForm, check_out: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="mb-3">
                <label className="form-label-custom">Room Selected:</label>
                <select
                  className="form-select-custom"
                  value={walkInForm.room_id}
                  onChange={(e) => setWalkInForm({ ...walkInForm, room_id: e.target.value })}
                  required
                >
                  <option value="">Select an available room ▾</option>
                  {dashboard.availableRooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      Room {r.room_number} ({r.room_type}) — ₹
                      {Number(r.price).toLocaleString('en-IN')}/night
                    </option>
                  ))}
                </select>
              </div>

              {selectedModalRoom && (
                <div
                  className="p-3 mb-3 rounded-3"
                  style={{
                    background: 'rgba(212, 175, 55, 0.08)',
                    border: '1px dashed rgba(212, 175, 55, 0.4)'
                  }}
                >
                  <div className="d-flex justify-content-between align-items-center">
                    <div>
                      <span className="small text-muted">Duration:</span>
                      <strong className="ms-1">
                        {modalNights === 1 ? '1 night' : `${modalNights} nights`}
                      </strong>
                    </div>
                    <div>
                      <span className="small text-muted">Total:</span>
                      <strong className="text-warning ms-1 fs-6">
                        {formatCurrency(modalTotal)}
                      </strong>
                    </div>
                  </div>
                </div>
              )}

              <div className="mb-4">
                <label className="form-label-custom">Payment Status:</label>
                <div className="d-flex gap-4 pt-1">
                  <div className="form-check">
                    <input
                      className="form-check-input"
                      type="radio"
                      id="payPending"
                      checked={walkInForm.payment_status === 'pending'}
                      onChange={() => setWalkInForm({ ...walkInForm, payment_status: 'pending' })}
                    />
                    <label className="form-check-label" htmlFor="payPending">
                      Pending
                    </label>
                  </div>
                  <div className="form-check">
                    <input
                      className="form-check-input"
                      type="radio"
                      id="payDesk"
                      checked={walkInForm.payment_status === 'paid'}
                      onChange={() => setWalkInForm({ ...walkInForm, payment_status: 'paid' })}
                    />
                    <label className="form-check-label" htmlFor="payDesk">
                      Paid at Desk
                    </label>
                  </div>
                </div>
              </div>

              <div className="d-flex justify-content-between align-items-center pt-2">
                <button
                  type="button"
                  className="btn btn-secondary px-4 py-2 rounded-pill"
                  onClick={() => setShowBookingModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-new-booking-cta px-4 py-2">
                  Confirm Booking
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SETTINGS MODAL */}
      {showSettingsModal && (
        <div className="modal-backdrop-custom" onClick={() => setShowSettingsModal(false)}>
          <div className="modal-card-luxury p-4" onClick={(e) => e.stopPropagation()}>
            <div className="d-flex justify-content-between align-items-center mb-2">
              <h5 className="mb-0" style={{ fontFamily: 'Cinzel, serif', color: 'var(--gold)' }}>
                <i className="bi bi-gear me-2"></i> System Settings
              </h5>
              <button
                type="button"
                className="btn-close"
                onClick={() => setShowSettingsModal(false)}
              />
            </div>
            <p className="small text-muted mb-3">Hotel Paradise Management Console Settings</p>
            <div className="list-group list-group-flush mb-3">
              <div
                className="list-group-item bg-transparent d-flex justify-content-between align-items-center"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                <span>Database Status</span>
                <span
                  className={`badge ${
                    dbHealth.includes('Connected') ? 'bg-success' : 'bg-danger'
                  }`}
                >
                  {dbHealth}
                </span>
              </div>
              <div
                className="list-group-item bg-transparent d-flex justify-content-between align-items-center"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                <span>Stack</span>
                <span>React + Node.js + PostgreSQL</span>
              </div>
              <div
                className="list-group-item bg-transparent d-flex justify-content-between align-items-center"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                <span>Current Administrator</span>
                <span className="text-warning fw-semibold">{admin.name}</span>
              </div>
              <div
                className="list-group-item bg-transparent d-flex justify-content-between align-items-center"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                <span>Currency</span>
                <span>INR (₹)</span>
              </div>
            </div>
            <div className="text-end">
              <button
                type="button"
                className="btn btn-sm btn-secondary"
                onClick={() => setShowSettingsModal(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
