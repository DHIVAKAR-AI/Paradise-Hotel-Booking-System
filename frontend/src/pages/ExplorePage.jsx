import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ThemeToggleButton from '../components/ThemeToggleButton.jsx';

const SLIDES = [
  [
    {
      title: 'Grand Lobby',
      badge: 'Featured',
      desc: '24/7 Reception',
      icon: 'bi-clock-history',
      image: '/images/lobby.jpg'
    },
    {
      title: 'Deluxe Suites',
      badge: 'Luxury',
      desc: 'Ocean View',
      icon: 'bi-water',
      image: '/images/room1.jpg'
    },
    {
      title: 'Oasis Pool',
      badge: 'Premium',
      desc: 'Temp Controlled',
      icon: 'bi-thermometer-half',
      image: '/images/pool.jpg'
    }
  ],
  [
    {
      title: 'Gourmet Dining',
      badge: 'Michelin Star',
      desc: 'Fine Cuisine & Bar',
      icon: 'bi-cup-hot',
      image: '/images/restaurant.jpg'
    },
    {
      title: 'Wellness Spa',
      badge: 'Holistic',
      desc: 'Rejuvenation & Sauna',
      icon: 'bi-flower1',
      image: '/images/spa.jpg'
    },
    {
      title: 'Zen Garden',
      badge: 'Tranquil',
      desc: 'Peaceful Nature Walk',
      icon: 'bi-tree',
      image: '/images/garden.jpg'
    }
  ]
];

const AMENITIES = [
  {
    icon: 'bi-wifi',
    title: 'Ultra High-Speed Wi-Fi',
    desc: 'Complimentary in all suites and public areas.'
  },
  {
    icon: 'bi-water',
    title: 'Infinity & Heated Pools',
    desc: 'Temperature controlled with ocean panoramas.'
  },
  {
    icon: 'bi-clock-history',
    title: '24/7 Concierge Service',
    desc: 'Personalized dining, transport & excursion bookings.'
  },
  {
    icon: 'bi-flower1',
    title: 'Full-Service Spa & Sauna',
    desc: 'Holistic massage therapies and herbal baths.'
  },
  {
    icon: 'bi-cup-hot',
    title: 'Fine Dining Restaurants',
    desc: 'Curated international menus and artisan mixology.'
  },
  {
    icon: 'bi-car-front',
    title: 'Valet Parking & Chauffeur',
    desc: 'Private airport shuttle and secure parking.'
  }
];

export default function ExplorePage() {
  const [activeSlide, setActiveSlide] = useState(0);
  const [showAmenities, setShowAmenities] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % SLIDES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const prevSlide = () => setActiveSlide((prev) => (prev - 1 + SLIDES.length) % SLIDES.length);
  const nextSlide = () => setActiveSlide((prev) => (prev + 1) % SLIDES.length);

  return (
    <div className="explore-shell page-shell">
      <header className="top-bar">
        <Link to="/" className="back-link">
          <span>←</span> Back to Welcome
        </Link>
        <ThemeToggleButton />
      </header>

      <main className="my-auto">
        <div className="page-header">
          <h1 className="page-title">Explore Hotel Paradise</h1>
          <p className="page-subtitle">Discover the luxury and comfort of our hotel.</p>
        </div>

        <div className="carousel-outer">
          <div className="row g-4 justify-content-center">
            {SLIDES[activeSlide].map((item) => (
              <div className="col-12 col-md-4" key={item.title}>
                <div className="explore-card">
                  <div className="card-img-wrapper">
                    <img src={item.image} alt={item.title} />
                    <span className="card-badge">{item.badge}</span>
                  </div>
                  <div className="card-body-custom">
                    <h3 className="card-title-custom">{item.title}</h3>
                    <p className="card-desc-custom">
                      <i className={`bi ${item.icon}`}></i> {item.desc}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            className="carousel-nav-btn prev"
            onClick={prevSlide}
            aria-label="Previous"
          >
            &#10094;
          </button>
          <button
            type="button"
            className="carousel-nav-btn next"
            onClick={nextSlide}
            aria-label="Next"
          >
            &#10095;
          </button>

          <div className="carousel-indicators-custom">
            {SLIDES.map((_, idx) => (
              <button
                key={idx}
                type="button"
                className={`dot-indicator ${activeSlide === idx ? 'active' : ''}`}
                onClick={() => setActiveSlide(idx)}
                aria-label={`Slide ${idx + 1}`}
              />
            ))}
          </div>

          <div className="text-center mb-3">
            <button
              type="button"
              className="btn-amenities"
              onClick={() => setShowAmenities(true)}
            >
              <span>View All Amenities</span>
              <span>➔</span>
            </button>
          </div>
        </div>
      </main>

      <footer className="footer-accent">
        &copy; {new Date().getFullYear()} Hotel Paradise. All rights reserved.
      </footer>

      {showAmenities && (
        <div
          className="modal-backdrop-custom"
          onClick={() => setShowAmenities(false)}
        >
          <div
            className="modal-card-luxury modal-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header-luxury d-flex justify-content-between align-items-center">
              <h5
                className="mb-0"
                style={{ fontFamily: 'Cinzel, serif', color: 'var(--gold)', fontSize: '1.5rem' }}
              >
                ✨ Hotel Paradise Amenities
              </h5>
              <button
                type="button"
                className="btn-close"
                onClick={() => setShowAmenities(false)}
                aria-label="Close"
              />
            </div>

            <div className="p-4">
              <div className="row g-3">
                {AMENITIES.map((amenity) => (
                  <div className="col-md-6" key={amenity.title}>
                    <div className="amenity-item">
                      <i className={`bi ${amenity.icon} amenity-icon`}></i>
                      <div>
                        <h6 className="mb-1">{amenity.title}</h6>
                        <small className="text-secondary">{amenity.desc}</small>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pb-4 text-center">
              <Link to="/customer" className="btn-amenities">
                <span>Book Your Stay Now</span>
                <span>➔</span>
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
