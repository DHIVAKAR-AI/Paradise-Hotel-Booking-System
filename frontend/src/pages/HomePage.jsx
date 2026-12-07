import React from 'react';
import { Link } from 'react-router-dom';
import ThemeToggleButton from '../components/ThemeToggleButton.jsx';

export default function HomePage() {
  const year = new Date().getFullYear();

  return (
    <div className="home-shell page-shell">
      <header className="top-navbar">
        <Link to="/" className="brand-logo">
          <span>🏨</span> HOTEL PARADISE
        </Link>
        <nav className="nav-actions">
          <ThemeToggleButton />
          <Link to="/customer" className="btn-nav-customer">
            Customer
          </Link>
          <Link to="/admin" className="btn-nav-admin">
            Admin Login
          </Link>
        </nav>
      </header>

      <main className="hero-section">
        <div className="hero-content">
          <h1 className="hero-title">Welcome to Hotel Paradise</h1>
          <p className="hero-subtitle">Experience luxury and comfort like never before.</p>
          <Link to="/explore" className="btn-explore">
            <span>EXPLORE HOTEL</span>
            <span className="arrow">➔</span>
          </Link>
        </div>
      </main>

      <footer className="footer-accent">
        &copy; {year} Hotel Paradise. All rights reserved.
      </footer>
    </div>
  );
}
