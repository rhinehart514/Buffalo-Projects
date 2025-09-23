/**
 * Resources Page - Fixed with inline styles
 */

import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';

interface Resource {
  name: string;
  description: string;
  url: string;
  type: string;
  tags: string[];
}

interface Category {
  id: string;
  title: string;
  description: string;
  resources: Resource[];
}

const ResourcesFixed = () => {
  const navigate = useNavigate();
  const { category } = useParams();
  const [selectedCategory, setSelectedCategory] = useState(category || 'all');
  const [searchTerm, setSearchTerm] = useState('');
  const [hoveredCard, setHoveredCard] = useState<string | null>(null);

  const categories: Category[] = [
    {
      id: 'start',
      title: 'Start Your Business',
      description: 'Everything you need to launch your business in Buffalo',
      resources: [
        {
          name: 'NYS Business Express',
          description: 'Register your business and get licenses/permits',
          url: 'https://businessexpress.ny.gov/',
          type: 'Government',
          tags: ['registration', 'permits', 'licenses']
        },
        {
          name: 'Buffalo Business License Center',
          description: 'City of Buffalo business licensing and permits',
          url: 'https://www.buffalony.gov/178/Licenses-Permits',
          type: 'Government',
          tags: ['permits', 'local', 'licensing']
        },
        {
          name: 'IRS EIN Assistant',
          description: 'Get your federal tax ID number online',
          url: 'https://www.irs.gov/businesses/small-businesses-self-employed/apply-for-an-employer-identification-number-ein-online',
          type: 'Federal',
          tags: ['tax', 'ein', 'federal']
        },
        {
          name: 'LegalZoom',
          description: 'Form your LLC or Corporation online',
          url: 'https://www.legalzoom.com/',
          type: 'Service',
          tags: ['legal', 'incorporation', 'llc']
        }
      ]
    },
    {
      id: 'funding',
      title: 'Funding & Grants',
      description: 'Find capital to grow your business',
      resources: [
        {
          name: '43North',
          description: '$5 million startup competition in Buffalo',
          url: 'https://www.43north.org/',
          type: 'Competition',
          tags: ['competition', 'funding', 'startup']
        },
        {
          name: 'Launch NY',
          description: 'Seed fund and mentoring for Upstate NY startups',
          url: 'https://www.launchny.org/',
          type: 'Investor',
          tags: ['seed', 'mentoring', 'funding']
        },
        {
          name: 'SBA Loans Buffalo',
          description: 'Small Business Administration loan programs',
          url: 'https://www.sba.gov/offices/district/ny/buffalo',
          type: 'Government',
          tags: ['loans', 'sba', 'federal']
        },
        {
          name: 'Empire State Development Grants',
          description: 'NY State business grants and incentives',
          url: 'https://esd.ny.gov/business-programs',
          type: 'Government',
          tags: ['grants', 'state', 'incentives']
        },
        {
          name: 'Buffalo Angels',
          description: 'Angel investor network in Western NY',
          url: 'https://www.buffaloangels.com/',
          type: 'Investor',
          tags: ['angels', 'investment', 'networking']
        }
      ]
    },
    {
      id: 'workspace',
      title: 'Workspace & Office',
      description: 'Find the perfect space for your business',
      resources: [
        {
          name: 'Innovation Center Buffalo',
          description: 'Incubator space in downtown Buffalo',
          url: 'https://innovationcenterbuffalo.org/',
          type: 'Incubator',
          tags: ['incubator', 'office', 'downtown']
        },
        {
          name: 'Dig Buffalo',
          description: 'Coworking space for creatives and entrepreneurs',
          url: 'https://www.digbuffalo.com/',
          type: 'Coworking',
          tags: ['coworking', 'creative', 'flexible']
        },
        {
          name: 'Seneca One',
          description: 'Modern office space in Buffalo\'s tallest building',
          url: 'https://senecaone.com/',
          type: 'Office',
          tags: ['office', 'downtown', 'premium']
        },
        {
          name: 'Buffalo Niagara Medical Campus',
          description: 'Space for health and life science companies',
          url: 'https://bnmc.org/',
          type: 'Specialized',
          tags: ['medical', 'biotech', 'research']
        }
      ]
    },
    {
      id: 'networking',
      title: 'Networking',
      description: 'Connect with Buffalo\'s entrepreneurial community',
      resources: [
        {
          name: 'StartUp Buffalo',
          description: 'Events and resources for Buffalo startups',
          url: 'https://www.startupbuffalo.org/',
          type: 'Community',
          tags: ['events', 'networking', 'startups']
        },
        {
          name: 'Buffalo Niagara Partnership',
          description: 'Regional chamber of commerce',
          url: 'https://www.thepartnership.org/',
          type: 'Chamber',
          tags: ['chamber', 'business', 'advocacy']
        },
        {
          name: '1 Million Cups Buffalo',
          description: 'Weekly entrepreneurship meetup',
          url: 'https://www.1millioncups.com/buffalo',
          type: 'Meetup',
          tags: ['weekly', 'pitch', 'networking']
        },
        {
          name: 'WNY Women\'s Foundation',
          description: 'Supporting women entrepreneurs',
          url: 'https://wnywomensfoundation.org/',
          type: 'Organization',
          tags: ['women', 'support', 'funding']
        }
      ]
    },
    {
      id: 'education',
      title: 'Education & Training',
      description: 'Build skills and knowledge for success',
      resources: [
        {
          name: 'SCORE Buffalo',
          description: 'Free business mentoring and workshops',
          url: 'https://www.score.org/buffalo',
          type: 'Mentoring',
          tags: ['mentoring', 'free', 'workshops']
        },
        {
          name: 'UB Center for Entrepreneurial Leadership',
          description: 'University at Buffalo entrepreneurship programs',
          url: 'https://www.buffalo.edu/cel.html',
          type: 'University',
          tags: ['education', 'university', 'programs']
        },
        {
          name: 'Canisius College Entrepreneurship',
          description: 'Business programs and resources',
          url: 'https://www.canisius.edu/academics/programs/entrepreneurship',
          type: 'University',
          tags: ['education', 'college', 'programs']
        },
        {
          name: 'Buffalo Public Library Business Resources',
          description: 'Free business databases and resources',
          url: 'https://www.buffalolib.org/research-resources/business',
          type: 'Library',
          tags: ['free', 'research', 'databases']
        }
      ]
    },
    {
      id: 'tools',
      title: 'Tools & Services',
      description: 'Essential business tools and local services',
      resources: [
        {
          name: 'Insyte Consulting',
          description: 'Manufacturing and business consulting',
          url: 'https://insyte-consulting.com/',
          type: 'Consulting',
          tags: ['consulting', 'manufacturing', 'strategy']
        },
        {
          name: 'Buffalo Web Design Companies',
          description: 'Local web development services',
          url: 'https://clutch.co/web-designers/buffalo',
          type: 'Directory',
          tags: ['web', 'design', 'development']
        },
        {
          name: 'WNY Accountants Directory',
          description: 'Find local CPAs and accountants',
          url: 'https://www.nysscpa.org/find-a-cpa',
          type: 'Directory',
          tags: ['accounting', 'cpa', 'tax']
        },
        {
          name: 'Buffalo Law Firms',
          description: 'Business and startup lawyers',
          url: 'https://www.martindale.com/buffalo/new-york/',
          type: 'Directory',
          tags: ['legal', 'lawyers', 'business']
        }
      ]
    }
  ];

  useEffect(() => {
    if (category) {
      setSelectedCategory(category);
    }
  }, [category]);

  const filteredResources = categories
    .filter(cat => selectedCategory === 'all' || cat.id === selectedCategory)
    .flatMap(cat => cat.resources)
    .filter(resource =>
      searchTerm === '' ||
      resource.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      resource.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      resource.tags.some(tag => tag.toLowerCase().includes(searchTerm.toLowerCase()))
    );

  const currentCategory = categories.find(cat => cat.id === selectedCategory);

  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: '#000',
      color: '#fff'
    }}>
      {/* Navigation */}
      <motion.nav
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        style={{
          padding: '24px',
          borderBottom: '1px solid rgba(255, 255, 255, 0.1)'
        }}
      >
        <div style={{
          maxWidth: '1400px',
          margin: '0 auto',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <motion.button
            onClick={() => navigate('/')}
            style={{
              color: '#9ca3af',
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '16px'
            }}
            whileHover={{ x: -5, color: '#fff' }}
            transition={{ type: "spring", stiffness: 300 }}
          >
            <svg style={{ width: '20px', height: '20px' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back to Home
          </motion.button>
          <h1 style={{
            fontSize: '24px',
            fontWeight: 'bold',
            color: '#fff'
          }}>
            Buffalo Resources
          </h1>
        </div>
      </motion.nav>

      {/* Search Bar */}
      <motion.div
        style={{
          padding: '32px 16px',
          maxWidth: '1400px',
          margin: '0 auto'
        }}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.1 }}
      >
        <motion.input
          type="text"
          placeholder="Search resources..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={{
            width: '100%',
            padding: '16px 24px',
            backgroundColor: 'rgba(255, 255, 255, 0.05)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            borderRadius: '8px',
            color: '#fff',
            fontSize: '16px',
            outline: 'none'
          }}
          whileFocus={{ scale: 1.01 }}
          transition={{ type: "spring", stiffness: 300 }}
        />
      </motion.div>

      {/* Category Filters */}
      <motion.div
        style={{
          padding: '0 16px 32px',
          maxWidth: '1400px',
          margin: '0 auto'
        }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6, delay: 0.2 }}
      >
        <div style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '8px'
        }}>
          <motion.button
            onClick={() => setSelectedCategory('all')}
            style={{
              padding: '12px 24px',
              backgroundColor: selectedCategory === 'all' ? '#fff' : 'rgba(255, 255, 255, 0.05)',
              color: selectedCategory === 'all' ? '#000' : '#9ca3af',
              border: selectedCategory === 'all' ? 'none' : '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '6px',
              fontSize: '14px',
              fontWeight: selectedCategory === 'all' ? '600' : '400',
              cursor: 'pointer',
              transition: 'all 0.2s'
            }}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            All Resources
          </motion.button>
          {categories.map((cat) => (
            <motion.button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              style={{
                padding: '12px 24px',
                backgroundColor: selectedCategory === cat.id ? '#fff' : 'rgba(255, 255, 255, 0.05)',
                color: selectedCategory === cat.id ? '#000' : '#9ca3af',
                border: selectedCategory === cat.id ? 'none' : '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '6px',
                fontSize: '14px',
                fontWeight: selectedCategory === cat.id ? '600' : '400',
                cursor: 'pointer',
                transition: 'all 0.2s'
              }}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              {cat.title}
            </motion.button>
          ))}
        </div>
      </motion.div>

      {/* Category Header */}
      <AnimatePresence mode="wait">
        {currentCategory && selectedCategory !== 'all' && (
          <motion.div
            key={selectedCategory}
            style={{
              padding: '0 16px 32px',
              maxWidth: '1400px',
              margin: '0 auto'
            }}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.4 }}
          >
            <div style={{
              backgroundColor: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '12px',
              padding: '32px'
            }}>
              <h2 style={{
                fontSize: '32px',
                fontWeight: 'bold',
                color: '#fff',
                marginBottom: '8px'
              }}>
                {currentCategory.title}
              </h2>
              <p style={{
                color: '#9ca3af',
                fontSize: '16px'
              }}>
                {currentCategory.description}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Resources Grid */}
      <motion.div
        style={{
          padding: '32px 16px',
          maxWidth: '1400px',
          margin: '0 auto'
        }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6, delay: 0.3 }}
        key={selectedCategory + searchTerm}
      >
        {filteredResources.length === 0 ? (
          <motion.div
            style={{
              textAlign: 'center',
              padding: '80px 0'
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6 }}
          >
            <p style={{
              color: '#6b7280',
              fontSize: '20px'
            }}>
              No resources found matching your criteria
            </p>
          </motion.div>
        ) : (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))',
            gap: '24px'
          }}>
            {filteredResources.map((resource, index) => (
              <motion.a
                key={resource.name}
                href={resource.url}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'block',
                  textDecoration: 'none'
                }}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: index * 0.05 }}
                onMouseEnter={() => setHoveredCard(resource.name)}
                onMouseLeave={() => setHoveredCard(null)}
              >
                <motion.div
                  style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    borderRadius: '12px',
                    padding: '24px',
                    height: '100%',
                    position: 'relative',
                    overflow: 'hidden',
                    cursor: 'pointer'
                  }}
                  whileHover={{
                    scale: 1.02,
                    borderColor: "rgba(255, 255, 255, 0.2)",
                  }}
                  transition={{ type: "spring", stiffness: 300, damping: 20 }}
                >
                  <div style={{ position: 'relative', zIndex: 10 }}>
                    <div style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      marginBottom: '16px'
                    }}>
                      <h3 style={{
                        fontSize: '20px',
                        fontWeight: '600',
                        color: '#fff',
                        marginBottom: '0',
                        lineHeight: '1.3'
                      }}>
                        {resource.name}
                      </h3>
                      <span style={{
                        fontSize: '12px',
                        backgroundColor: '#000',
                        color: '#9ca3af',
                        padding: '4px 8px',
                        border: '1px solid rgba(255, 255, 255, 0.1)',
                        borderRadius: '4px',
                        whiteSpace: 'nowrap'
                      }}>
                        {resource.type}
                      </span>
                    </div>
                    <p style={{
                      color: '#9ca3af',
                      marginBottom: '16px',
                      lineHeight: '1.5'
                    }}>
                      {resource.description}
                    </p>
                    <div style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '8px',
                      marginBottom: '16px'
                    }}>
                      {resource.tags.map((tag) => (
                        <motion.span
                          key={tag}
                          style={{
                            fontSize: '12px',
                            backgroundColor: '#000',
                            color: '#9ca3af',
                            padding: '4px 8px',
                            border: '1px solid rgba(255, 255, 255, 0.1)',
                            borderRadius: '4px'
                          }}
                          whileHover={{ scale: 1.1 }}
                        >
                          {tag}
                        </motion.span>
                      ))}
                    </div>
                    <motion.div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        color: hoveredCard === resource.name ? '#fff' : '#9ca3af',
                        transition: 'color 0.2s'
                      }}
                      animate={{ x: hoveredCard === resource.name ? 5 : 0 }}
                      transition={{ type: "spring", stiffness: 300 }}
                    >
                      <span style={{ fontSize: '14px' }}>Visit Website</span>
                      <svg style={{ width: '16px', height: '16px' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                      </svg>
                    </motion.div>
                  </div>
                </motion.div>
              </motion.a>
            ))}
          </div>
        )}
      </motion.div>

      {/* Footer */}
      <motion.footer
        style={{
          padding: '48px 16px',
          borderTop: '1px solid rgba(255, 255, 255, 0.1)',
          marginTop: '80px'
        }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6, delay: 0.4 }}
      >
        <div style={{
          maxWidth: '1200px',
          margin: '0 auto',
          textAlign: 'center'
        }}>
          <p style={{
            color: '#6b7280',
            fontSize: '16px'
          }}>
            Buffalo Projects – Your entrepreneurial resource hub
          </p>
          <p style={{
            color: '#4b5563',
            fontSize: '14px',
            marginTop: '8px'
          }}>
            Know a resource we should add? Contact us
          </p>
        </div>
      </motion.footer>

      {/* Mobile responsive styles */}
      <style>{`
        @media (max-width: 768px) {
          .grid-resources {
            grid-template-columns: 1fr !important;
          }

          .filter-buttons {
            flex-direction: column !important;
            align-items: stretch !important;
          }

          .filter-buttons button {
            width: 100% !important;
            margin-bottom: 8px !important;
          }

          nav > div {
            flex-direction: column !important;
            gap: 16px !important;
            text-align: center !important;
          }

          h1 {
            order: -1 !important;
          }
        }
      `}</style>
    </div>
  );
};

export default ResourcesFixed;