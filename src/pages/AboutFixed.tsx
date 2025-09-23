/**
 * About Page - Fixed with inline styles
 */

import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';

const AboutFixed = () => {
  const navigate = useNavigate();

  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: '#000',
      color: '#fff'
    }}>
      {/* Navigation */}
      <nav style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.95)',
        backdropFilter: 'blur(10px)',
        borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
        padding: '16px 24px',
        zIndex: 1000
      }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          maxWidth: '1200px',
          margin: '0 auto'
        }}>
          <button
            onClick={() => navigate('/')}
            style={{
              fontSize: '24px',
              fontWeight: 'bold',
              color: '#60a5fa',
              background: 'none',
              border: 'none',
              cursor: 'pointer'
            }}
          >
            Buffalo Projects
          </button>

          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '32px'
          }}>
            <button
              onClick={() => navigate('/projects')}
              style={{
                color: '#9ca3af',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                fontSize: '16px'
              }}
            >
              Projects
            </button>
            <button
              onClick={() => navigate('/resources')}
              style={{
                color: '#9ca3af',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                fontSize: '16px'
              }}
            >
              Resources
            </button>
            <button
              onClick={() => navigate('/signin')}
              style={{
                padding: '8px 16px',
                backgroundColor: '#3b82f6',
                color: '#fff',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: '500'
              }}
            >
              Sign In
            </button>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <div style={{ paddingTop: '80px' }}>
        {/* Hero Section */}
        <section style={{ padding: '80px 24px' }}>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            style={{
              maxWidth: '1000px',
              margin: '0 auto',
              textAlign: 'center'
            }}
          >
            <h1 style={{
              fontSize: '48px',
              fontWeight: 'bold',
              marginBottom: '24px',
              lineHeight: '1.1'
            }}>
              Your Persistent Workspace for
              <span style={{ color: '#3b82f6' }}> Entrepreneurial Ideas</span>
            </h1>
            <p style={{
              fontSize: '20px',
              color: '#9ca3af',
              marginBottom: '48px',
              lineHeight: '1.6',
              maxWidth: '800px',
              margin: '0 auto 48px'
            }}>
              Buffalo Projects is where your business ideas live, evolve, and grow.
              Never lose context on your entrepreneurial journey again.
            </p>

            {/* Stats */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '32px',
              marginBottom: '64px'
            }}>
              <div style={{ textAlign: 'center' }}>
                <div style={{
                  fontSize: '32px',
                  fontWeight: 'bold',
                  color: '#3b82f6',
                  marginBottom: '8px'
                }}>
                  500+
                </div>
                <div style={{
                  fontSize: '14px',
                  color: '#6b7280'
                }}>
                  Active Projects
                </div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{
                  fontSize: '32px',
                  fontWeight: 'bold',
                  color: '#10b981',
                  marginBottom: '8px'
                }}>
                  10K+
                </div>
                <div style={{
                  fontSize: '14px',
                  color: '#6b7280'
                }}>
                  Pivots Tracked
                </div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{
                  fontSize: '32px',
                  fontWeight: 'bold',
                  color: '#f59e0b',
                  marginBottom: '8px'
                }}>
                  99%
                </div>
                <div style={{
                  fontSize: '14px',
                  color: '#6b7280'
                }}>
                  Context Retained
                </div>
              </div>
            </div>
          </motion.div>
        </section>

        {/* Features Section */}
        <section style={{
          padding: '64px 24px',
          backgroundColor: 'rgba(255, 255, 255, 0.02)'
        }}>
          <div style={{
            maxWidth: '1200px',
            margin: '0 auto'
          }}>
            <div style={{
              textAlign: 'center',
              marginBottom: '64px'
            }}>
              <h2 style={{
                fontSize: '36px',
                fontWeight: 'bold',
                marginBottom: '16px'
              }}>
                Built for How You Actually Work
              </h2>
              <p style={{
                fontSize: '18px',
                color: '#9ca3af'
              }}>
                Simple tools that understand the entrepreneurial process
              </p>
            </div>

            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
              gap: '32px'
            }}>
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.1 }}
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.05)',
                  padding: '32px',
                  borderRadius: '12px',
                  border: '1px solid rgba(255, 255, 255, 0.1)'
                }}
              >
                <div style={{
                  fontSize: '32px',
                  marginBottom: '16px'
                }}>
                  🧠
                </div>
                <h3 style={{
                  fontSize: '20px',
                  fontWeight: '600',
                  marginBottom: '12px'
                }}>
                  Never Lose Context
                </h3>
                <p style={{
                  color: '#9ca3af',
                  lineHeight: '1.6'
                }}>
                  Your ideas evolve. We remember every iteration, every pivot, every breakthrough moment.
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.2 }}
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.05)',
                  padding: '32px',
                  borderRadius: '12px',
                  border: '1px solid rgba(255, 255, 255, 0.1)'
                }}
              >
                <div style={{
                  fontSize: '32px',
                  marginBottom: '16px'
                }}>
                  🚀
                </div>
                <h3 style={{
                  fontSize: '20px',
                  fontWeight: '600',
                  marginBottom: '12px'
                }}>
                  Built for Builders
                </h3>
                <p style={{
                  color: '#9ca3af',
                  lineHeight: '1.6'
                }}>
                  From garage to IPO, we're the persistent workspace that scales with your ambition.
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.3 }}
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.05)',
                  padding: '32px',
                  borderRadius: '12px',
                  border: '1px solid rgba(255, 255, 255, 0.1)'
                }}
              >
                <div style={{
                  fontSize: '32px',
                  marginBottom: '16px'
                }}>
                  🦬
                </div>
                <h3 style={{
                  fontSize: '20px',
                  fontWeight: '600',
                  marginBottom: '12px'
                }}>
                  Buffalo Strong
                </h3>
                <p style={{
                  color: '#9ca3af',
                  lineHeight: '1.6'
                }}>
                  Celebrating the grit, creativity, and community that makes Buffalo's startup scene unique.
                </p>
              </motion.div>
            </div>
          </div>
        </section>

        {/* Creator Story */}
        <section style={{
          padding: '64px 24px'
        }}>
          <div style={{
            maxWidth: '1000px',
            margin: '0 auto'
          }}>
            <div style={{
              textAlign: 'center',
              marginBottom: '48px'
            }}>
              <h2 style={{
                fontSize: '36px',
                fontWeight: 'bold',
                marginBottom: '16px'
              }}>
                Built by Students, for Students
              </h2>
            </div>

            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))',
              gap: '48px',
              alignItems: 'center'
            }}>
              <div style={{ textAlign: 'center' }}>
                <div style={{
                  width: '96px',
                  height: '96px',
                  backgroundColor: '#3b82f6',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '24px',
                  fontWeight: 'bold',
                  color: '#fff',
                  margin: '0 auto 16px'
                }}>
                  JR
                </div>
                <h3 style={{
                  fontSize: '20px',
                  fontWeight: '600',
                  marginBottom: '8px'
                }}>
                  Jacob Rhinehart
                </h3>
                <p style={{
                  color: '#9ca3af',
                  marginBottom: '16px'
                }}>
                  University at Buffalo Student
                </p>
                <div style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.05)',
                  padding: '24px',
                  borderRadius: '12px',
                  border: '1px solid rgba(255, 255, 255, 0.1)'
                }}>
                  <p style={{
                    color: '#9ca3af',
                    fontStyle: 'italic',
                    lineHeight: '1.6'
                  }}>
                    "I kept losing context on my projects. Six months later, I couldn't remember
                    why I made certain decisions or what I was thinking when I pivoted."
                  </p>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                <div>
                  <h4 style={{
                    fontSize: '18px',
                    fontWeight: '600',
                    marginBottom: '12px'
                  }}>
                    The Problem
                  </h4>
                  <ul style={{
                    listStyle: 'none',
                    padding: 0,
                    margin: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px'
                  }}>
                    <li style={{ color: '#9ca3af' }}>• Business ideas evolve across semesters and breaks</li>
                    <li style={{ color: '#9ca3af' }}>• Losing track of why decisions were made</li>
                    <li style={{ color: '#9ca3af' }}>• No persistent workspace that remembers context</li>
                    <li style={{ color: '#9ca3af' }}>• Existing tools don't understand the student journey</li>
                  </ul>
                </div>

                <div>
                  <h4 style={{
                    fontSize: '18px',
                    fontWeight: '600',
                    marginBottom: '12px'
                  }}>
                    The Solution
                  </h4>
                  <ul style={{
                    listStyle: 'none',
                    padding: 0,
                    margin: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px'
                  }}>
                    <li style={{ color: '#9ca3af' }}>• Remember every iteration and pivot automatically</li>
                    <li style={{ color: '#9ca3af' }}>• No accounts needed - just grab your code and go</li>
                    <li style={{ color: '#9ca3af' }}>• Built for the way students actually work</li>
                    <li style={{ color: '#9ca3af' }}>• Your entrepreneurial memory, persistent across years</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Buffalo Connection */}
        <section style={{
          padding: '64px 24px',
          backgroundColor: 'rgba(255, 255, 255, 0.02)'
        }}>
          <div style={{
            maxWidth: '1000px',
            margin: '0 auto',
            textAlign: 'center'
          }}>
            <h2 style={{
              fontSize: '36px',
              fontWeight: 'bold',
              marginBottom: '24px'
            }}>
              Made in Buffalo
            </h2>
            <p style={{
              fontSize: '18px',
              color: '#9ca3af',
              marginBottom: '48px',
              lineHeight: '1.6'
            }}>
              From the city that brought you wings, we're bringing you wings for your startup.
              Built by Buffalo entrepreneurs, for Buffalo entrepreneurs.
            </p>

            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))',
              gap: '32px',
              textAlign: 'left'
            }}>
              <div>
                <h3 style={{
                  fontSize: '20px',
                  fontWeight: '600',
                  marginBottom: '16px'
                }}>
                  Why Buffalo?
                </h3>
                <ul style={{
                  listStyle: 'none',
                  padding: 0,
                  margin: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px'
                }}>
                  <li style={{ color: '#9ca3af' }}>• World-class talent from UB and local colleges</li>
                  <li style={{ color: '#9ca3af' }}>• Growing tech scene with 43North leading the charge</li>
                  <li style={{ color: '#9ca3af' }}>• Affordable living meets ambitious thinking</li>
                  <li style={{ color: '#9ca3af' }}>• Community that celebrates builders and dreamers</li>
                </ul>
              </div>

              <div>
                <h3 style={{
                  fontSize: '20px',
                  fontWeight: '600',
                  marginBottom: '16px'
                }}>
                  Join the Movement
                </h3>
                <p style={{
                  color: '#9ca3af',
                  marginBottom: '24px',
                  lineHeight: '1.6'
                }}>
                  Whether you're a student with an idea, a founder finding product-market fit,
                  or a serial entrepreneur on your next venture, Buffalo Projects is your home base.
                </p>
                <button
                  onClick={() => navigate('/create')}
                  style={{
                    padding: '12px 24px',
                    backgroundColor: '#3b82f6',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '8px',
                    fontSize: '16px',
                    fontWeight: '500',
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                >
                  Start Your Journey
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section style={{
          padding: '80px 24px'
        }}>
          <div style={{
            maxWidth: '800px',
            margin: '0 auto',
            textAlign: 'center'
          }}>
            <h2 style={{
              fontSize: '40px',
              fontWeight: 'bold',
              marginBottom: '24px'
            }}>
              Ready to Build?
            </h2>
            <p style={{
              fontSize: '20px',
              color: '#9ca3af',
              marginBottom: '32px'
            }}>
              Your context is waiting. Your journey starts here.
            </p>
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
              justifyContent: 'center',
              alignItems: 'center'
            }}>
              <button
                onClick={() => navigate('/create')}
                style={{
                  padding: '16px 32px',
                  backgroundColor: '#fff',
                  color: '#000',
                  border: 'none',
                  borderRadius: '8px',
                  fontSize: '16px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  minWidth: '200px'
                }}
              >
                Create Project
              </button>
              <button
                onClick={() => navigate('/projects')}
                style={{
                  padding: '16px 32px',
                  backgroundColor: 'transparent',
                  color: '#9ca3af',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  borderRadius: '8px',
                  fontSize: '16px',
                  fontWeight: '500',
                  cursor: 'pointer',
                  minWidth: '200px'
                }}
              >
                Explore Projects
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Mobile styles */}
      <style>{`
        @media (max-width: 768px) {
          nav > div {
            flex-direction: column;
            gap: 16px;
          }

          nav > div > div {
            gap: 16px;
          }

          h1 {
            font-size: 32px !important;
          }

          h2 {
            font-size: 28px !important;
          }

          .grid-stats {
            grid-template-columns: 1fr !important;
            gap: 16px !important;
          }

          .grid-features {
            grid-template-columns: 1fr !important;
          }

          .grid-story {
            grid-template-columns: 1fr !important;
            gap: 32px !important;
          }

          .grid-buffalo {
            grid-template-columns: 1fr !important;
          }

          .cta-buttons {
            flex-direction: column !important;
          }
        }
      `}</style>
    </div>
  );
};

export default AboutFixed;