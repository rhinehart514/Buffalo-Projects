import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';

// Fixed Landing Page with proper styles
const LandingFixed: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('canvas');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#000', color: '#fff' }}>
      {/* Navigation */}
      <nav style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        backgroundColor: 'rgba(0,0,0,0.9)',
        backdropFilter: 'blur(10px)',
        borderBottom: '1px solid rgba(255,255,255,0.1)',
        zIndex: 50
      }}>
        <div style={{
          maxWidth: '1280px',
          margin: '0 auto',
          padding: '0 24px',
          height: '64px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}>
          {/* Logo */}
          <div
            onClick={() => navigate('/')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              cursor: 'pointer'
            }}
          >
            <div style={{
              width: '40px',
              height: '40px',
              backgroundColor: '#3b82f6',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '20px',
              fontWeight: 'bold'
            }}>
              B
            </div>
            <span style={{ fontSize: '18px', fontWeight: '600' }}>Buffalo Projects</span>
          </div>

          {/* Desktop Nav */}
          <div style={{
            display: 'none',
            gap: '32px',
            alignItems: 'center'
          }} className="desktop-nav">
            <a href="#features" style={{ color: '#9ca3af', textDecoration: 'none' }}>Features</a>
            <a href="#demo" style={{ color: '#9ca3af', textDecoration: 'none' }}>Demo</a>
            <a href="#testimonials" style={{ color: '#9ca3af', textDecoration: 'none' }}>Success Stories</a>
            <a href="#pricing" style={{ color: '#9ca3af', textDecoration: 'none' }}>Pricing</a>
          </div>

          {/* Desktop CTA */}
          <div style={{
            display: 'none',
            gap: '16px',
            alignItems: 'center'
          }} className="desktop-cta">
            <button
              onClick={() => navigate('/signin')}
              style={{
                padding: '8px 20px',
                backgroundColor: 'transparent',
                color: '#fff',
                border: '1px solid rgba(255,255,255,0.2)',
                borderRadius: '8px',
                cursor: 'pointer',
                fontSize: '14px'
              }}
            >
              Sign In
            </button>
            <button
              onClick={() => navigate('/create')}
              style={{
                padding: '8px 20px',
                backgroundColor: '#3b82f6',
                color: '#fff',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer',
                fontSize: '14px'
              }}
            >
              Start Free
            </button>
          </div>

          {/* Mobile Menu Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            style={{
              display: 'block',
              padding: '8px',
              backgroundColor: 'transparent',
              border: 'none',
              color: '#fff',
              cursor: 'pointer'
            }}
            className="mobile-menu-btn"
            aria-label="Toggle menu"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              {mobileMenuOpen ? (
                <path d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path d="M3 12h18M3 6h18M3 18h18" />
              )}
            </svg>
          </button>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div style={{
            backgroundColor: 'rgba(0,0,0,0.95)',
            borderTop: '1px solid rgba(255,255,255,0.1)',
            padding: '20px'
          }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <a href="#features" style={{ color: '#9ca3af', textDecoration: 'none', padding: '8px 0' }}>Features</a>
              <a href="#demo" style={{ color: '#9ca3af', textDecoration: 'none', padding: '8px 0' }}>Demo</a>
              <a href="#testimonials" style={{ color: '#9ca3af', textDecoration: 'none', padding: '8px 0' }}>Success Stories</a>
              <a href="#pricing" style={{ color: '#9ca3af', textDecoration: 'none', padding: '8px 0' }}>Pricing</a>
              <div style={{ paddingTop: '16px', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
                <button
                  onClick={() => navigate('/signin')}
                  style={{
                    width: '100%',
                    padding: '12px',
                    marginBottom: '8px',
                    backgroundColor: 'transparent',
                    color: '#fff',
                    border: '1px solid rgba(255,255,255,0.2)',
                    borderRadius: '8px',
                    cursor: 'pointer'
                  }}
                >
                  Sign In
                </button>
                <button
                  onClick={() => navigate('/create')}
                  style={{
                    width: '100%',
                    padding: '12px',
                    backgroundColor: '#3b82f6',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '8px',
                    cursor: 'pointer'
                  }}
                >
                  Start Free
                </button>
              </div>
            </div>
          </div>
        )}
      </nav>

      {/* Hero Section */}
      <section style={{
        paddingTop: '120px',
        paddingBottom: '80px',
        paddingLeft: '24px',
        paddingRight: '24px'
      }}>
        <div style={{
          maxWidth: '1280px',
          margin: '0 auto',
          textAlign: 'center'
        }}>
          {/* Badge */}
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 16px',
            backgroundColor: 'rgba(59, 130, 246, 0.1)',
            border: '1px solid rgba(59, 130, 246, 0.2)',
            borderRadius: '24px',
            marginBottom: '32px'
          }}>
            <span style={{
              width: '8px',
              height: '8px',
              backgroundColor: '#3b82f6',
              borderRadius: '50%',
              display: 'inline-block'
            }}></span>
            <span style={{ fontSize: '14px', color: '#60a5fa' }}>
              Trusted by 500+ Buffalo Entrepreneurs
            </span>
          </div>

          {/* Headline */}
          <h1 style={{
            fontSize: 'clamp(2.5rem, 8vw, 5rem)',
            fontWeight: 'bold',
            marginBottom: '24px',
            lineHeight: '1.1'
          }}>
            Build Your{' '}
            <span style={{
              background: 'linear-gradient(to right, #3b82f6, #a855f7)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text'
            }}>
              Startup Empire
            </span>
          </h1>

          {/* Subheadline */}
          <p style={{
            fontSize: 'clamp(1rem, 3vw, 1.5rem)',
            color: '#9ca3af',
            maxWidth: '800px',
            margin: '0 auto 48px',
            lineHeight: '1.6'
          }}>
            The complete entrepreneurial platform designed for Buffalo.
            Transform your ideas into thriving businesses with AI-powered tools and local connections.
          </p>

          {/* CTA Buttons */}
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
            alignItems: 'center',
            justifyContent: 'center'
          }} className="hero-cta">
            <button
              onClick={() => navigate('/create')}
              style={{
                padding: '16px 32px',
                backgroundColor: '#3b82f6',
                color: '#fff',
                border: 'none',
                borderRadius: '12px',
                fontSize: '18px',
                fontWeight: '600',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              Start Building Free
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </button>
            <button
              onClick={() => {
                const demoSection = document.getElementById('demo');
                if (demoSection) {
                  demoSection.scrollIntoView({ behavior: 'smooth' });
                }
              }}
              style={{
                padding: '16px 32px',
                backgroundColor: 'transparent',
                color: '#fff',
                border: '2px solid rgba(255,255,255,0.2)',
                borderRadius: '12px',
                fontSize: '18px',
                fontWeight: '600',
                cursor: 'pointer'
              }}
            >
              Watch Demo
            </button>
          </div>

          {/* Trust Indicators */}
          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '24px',
            justifyContent: 'center',
            marginTop: '48px',
            fontSize: '14px',
            color: '#6b7280'
          }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              ✓ No credit card required
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              ✓ Free forever
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              ✓ 30-second setup
            </span>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" style={{
        padding: '80px 24px',
        backgroundColor: 'rgba(255,255,255,0.02)'
      }}>
        <div style={{ maxWidth: '1280px', margin: '0 auto' }}>
          <h2 style={{
            fontSize: 'clamp(2rem, 5vw, 3rem)',
            textAlign: 'center',
            marginBottom: '16px'
          }}>
            Everything You Need to Succeed
          </h2>
          <p style={{
            fontSize: '18px',
            color: '#9ca3af',
            textAlign: 'center',
            marginBottom: '48px'
          }}>
            Professional tools designed specifically for Buffalo entrepreneurs
          </p>

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: '24px'
          }}>
            {[
              { icon: '🚀', title: 'Business Model Canvas', desc: 'Visualize and validate your entire business model with our AI-powered canvas tool.' },
              { icon: '🤖', title: 'AI Business Advisor', desc: 'Get personalized insights and recommendations based on Buffalo market data.' },
              { icon: '📊', title: 'Progress Tracking', desc: 'Monitor your startup journey with automated milestone tracking and pivot detection.' },
              { icon: '🤝', title: 'Buffalo Network', desc: 'Connect with local mentors, investors, and fellow entrepreneurs in the ecosystem.' },
              { icon: '📈', title: 'MVP Planning', desc: 'Build and launch your minimum viable product with our guided workflow system.' },
              { icon: '📝', title: 'Project Journal', desc: 'Document your entrepreneurial journey with timestamped entries and insights.' }
            ].map((feature, idx) => (
              <div key={idx} style={{
                padding: '24px',
                backgroundColor: 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '12px'
              }}>
                <div style={{ fontSize: '32px', marginBottom: '16px' }}>{feature.icon}</div>
                <h3 style={{ fontSize: '20px', marginBottom: '8px' }}>{feature.title}</h3>
                <p style={{ color: '#9ca3af', fontSize: '14px' }}>{feature.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Demo Section */}
      <section id="demo" style={{ padding: '80px 24px' }}>
        <div style={{ maxWidth: '1280px', margin: '0 auto' }}>
          <h2 style={{
            fontSize: 'clamp(2rem, 5vw, 3rem)',
            textAlign: 'center',
            marginBottom: '48px'
          }}>
            See It In Action
          </h2>

          {/* Tab Buttons */}
          <div style={{
            display: 'flex',
            justifyContent: 'center',
            marginBottom: '32px',
            gap: '8px',
            flexWrap: 'wrap'
          }}>
            {['canvas', 'pivot', 'journal'].map(tab => (
              <button
                key={tab}
                onClick={() => {
                  setIsLoading(true);
                  setActiveTab(tab);
                  setTimeout(() => setIsLoading(false), 300);
                }}
                style={{
                  padding: '12px 24px',
                  backgroundColor: activeTab === tab ? '#3b82f6' : 'transparent',
                  color: activeTab === tab ? '#fff' : '#9ca3af',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontSize: '14px',
                  textTransform: 'capitalize'
                }}
              >
                {tab === 'canvas' ? '📊 Business Canvas' :
                 tab === 'pivot' ? '🔄 Pivot Tracking' :
                 '📝 Project Journal'}
              </button>
            ))}
          </div>

          {/* Demo Content */}
          <div style={{
            backgroundColor: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: '12px',
            padding: '32px',
            minHeight: '400px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            {isLoading ? (
              <div style={{ textAlign: 'center' }}>
                <div style={{
                  width: '40px',
                  height: '40px',
                  border: '3px solid rgba(255,255,255,0.1)',
                  borderTop: '3px solid #3b82f6',
                  borderRadius: '50%',
                  animation: 'spin 1s linear infinite',
                  margin: '0 auto 16px'
                }}></div>
                <p style={{ color: '#9ca3af' }}>Loading demo...</p>
              </div>
            ) : (
              <div style={{ width: '100%' }}>
                {activeTab === 'canvas' && (
                  <div>
                    <h3 style={{ marginBottom: '24px' }}>Business Model Canvas</h3>
                    <div style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                      gap: '16px'
                    }}>
                      {['Value Propositions', 'Customer Segments', 'Channels', 'Customer Relationships'].map(block => (
                        <div key={block} style={{
                          padding: '16px',
                          backgroundColor: 'rgba(59, 130, 246, 0.1)',
                          border: '1px solid rgba(59, 130, 246, 0.2)',
                          borderRadius: '8px'
                        }}>
                          <h4 style={{ fontSize: '14px', color: '#60a5fa', marginBottom: '8px' }}>{block}</h4>
                          <p style={{ fontSize: '13px', color: '#9ca3af' }}>Sample content here</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {activeTab === 'pivot' && (
                  <div>
                    <h3 style={{ marginBottom: '24px' }}>Pivot Timeline</h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      {['Nov 2024: B2C → B2B', 'Dec 2024: Subscription → Freemium', 'Jan 2025: Global → Local'].map(pivot => (
                        <div key={pivot} style={{
                          padding: '16px',
                          backgroundColor: 'rgba(168, 85, 247, 0.1)',
                          border: '1px solid rgba(168, 85, 247, 0.2)',
                          borderRadius: '8px'
                        }}>
                          <p style={{ color: '#a78bfa' }}>{pivot}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {activeTab === 'journal' && (
                  <div>
                    <h3 style={{ marginBottom: '24px' }}>Project Journal</h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      {['Today: Met with potential co-founder', 'Yesterday: Validated problem with 10 interviews', '3 days ago: Completed market research'].map(entry => (
                        <div key={entry} style={{
                          padding: '16px',
                          backgroundColor: 'rgba(34, 197, 94, 0.1)',
                          border: '1px solid rgba(34, 197, 94, 0.2)',
                          borderRadius: '8px'
                        }}>
                          <p style={{ fontSize: '14px' }}>{entry}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section id="pricing" style={{
        padding: '80px 24px',
        background: 'linear-gradient(to bottom, transparent, rgba(59, 130, 246, 0.05))'
      }}>
        <div style={{ maxWidth: '800px', margin: '0 auto', textAlign: 'center' }}>
          <h2 style={{
            fontSize: 'clamp(2rem, 5vw, 3rem)',
            marginBottom: '24px'
          }}>
            Ready to Build Something Amazing?
          </h2>
          <p style={{
            fontSize: '20px',
            color: '#9ca3af',
            marginBottom: '48px'
          }}>
            Join Buffalo's entrepreneurial revolution. Your workspace is waiting.
          </p>
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
            alignItems: 'center'
          }}>
            <button
              onClick={() => navigate('/create')}
              style={{
                padding: '16px 48px',
                backgroundColor: '#3b82f6',
                color: '#fff',
                border: 'none',
                borderRadius: '12px',
                fontSize: '18px',
                fontWeight: '600',
                cursor: 'pointer'
              }}
            >
              Start Your Workspace
            </button>
            <button
              onClick={() => navigate('/create?type=student')}
              style={{
                padding: '16px 48px',
                backgroundColor: 'rgba(255,255,255,0.05)',
                color: '#fff',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '12px',
                fontSize: '18px',
                fontWeight: '600',
                cursor: 'pointer'
              }}
            >
              🎓 I'm a Student
            </button>
          </div>
        </div>
      </section>

      {/* Add responsive styles */}
      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }

        @media (min-width: 768px) {
          .desktop-nav { display: flex !important; }
          .desktop-cta { display: flex !important; }
          .mobile-menu-btn { display: none !important; }
          .hero-cta { flex-direction: row !important; }
        }
      `}</style>
    </div>
  );
};

export default LandingFixed;