import { useState, useEffect } from 'react';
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

const Resources = () => {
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

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.05,
        delayChildren: 0.1
      }
    }
  };

  const itemVariants = {
    hidden: { y: 20, opacity: 0 },
    visible: {
      y: 0,
      opacity: 1,
      transition: {
        type: "spring" as const,
        stiffness: 100,
        damping: 12
      }
    }
  };

  return (
    <div className="min-h-screen bg-black">
      {/* Navigation with smooth animation */}
      <motion.nav 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="p-6 border-b border-gray-900"
      >
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <motion.button
            onClick={() => navigate('/')}
            className="text-gray-500 hover:text-white transition-colors flex items-center gap-2"
            whileHover={{ x: -5 }}
            transition={{ type: "spring", stiffness: 300 }}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back to Home
          </motion.button>
          <h1 className="text-2xl font-bold text-white">Buffalo Resources</h1>
        </div>
      </motion.nav>

      {/* Search Bar with animation */}
      <motion.div 
        className="px-4 py-8 max-w-7xl mx-auto"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.1 }}
      >
        <motion.input
          type="text"
          placeholder="Search resources..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full px-6 py-4 bg-gray-950 border border-gray-900 text-white placeholder-gray-600 focus:outline-none focus:border-gray-700 transition-colors"
          whileFocus={{ scale: 1.01 }}
          transition={{ type: "spring", stiffness: 300 }}
        />
      </motion.div>

      {/* Category Filters with smooth transitions */}
      <motion.div 
        className="px-4 pb-8 max-w-7xl mx-auto"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6, delay: 0.2 }}
      >
        <div className="flex flex-wrap gap-2">
          <motion.button
            onClick={() => setSelectedCategory('all')}
            className={`px-6 py-3 transition-all ${
              selectedCategory === 'all'
                ? 'bg-white text-black font-semibold'
                : 'bg-gray-950 text-gray-400 hover:text-white border border-gray-900 hover:border-gray-700'
            }`}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            All Resources
          </motion.button>
          {categories.map((cat) => (
            <motion.button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-6 py-3 transition-all ${
                selectedCategory === cat.id
                  ? 'bg-white text-black font-semibold'
                  : 'bg-gray-950 text-gray-400 hover:text-white border border-gray-900 hover:border-gray-700'
              }`}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              {cat.title}
            </motion.button>
          ))}
        </div>
      </motion.div>

      {/* Category Header with animation */}
      <AnimatePresence mode="wait">
        {currentCategory && selectedCategory !== 'all' && (
          <motion.div 
            key={selectedCategory}
            className="px-4 pb-8 max-w-7xl mx-auto"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.4 }}
          >
            <div className="bg-gray-950 border border-gray-900 p-8">
              <h2 className="text-3xl font-bold text-white mb-2">{currentCategory.title}</h2>
              <p className="text-gray-400">{currentCategory.description}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Resources Grid with staggered animation */}
      <motion.div 
        className="px-4 py-8 max-w-7xl mx-auto"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        key={selectedCategory + searchTerm}
      >
        {filteredResources.length === 0 ? (
          <motion.div 
            className="text-center py-20"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6 }}
          >
            <p className="text-gray-500 text-xl">No resources found matching your criteria</p>
          </motion.div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredResources.map((resource) => (
              <motion.a
                key={resource.name}
                href={resource.url}
                target="_blank"
                rel="noopener noreferrer"
                variants={itemVariants}
                className="block"
                onMouseEnter={() => setHoveredCard(resource.name)}
                onMouseLeave={() => setHoveredCard(null)}
              >
                <motion.div
                  className="bg-gray-950 border border-gray-900 p-6 h-full relative overflow-hidden group"
                  whileHover={{ 
                    scale: 1.02,
                    borderColor: "#525252",
                  }}
                  transition={{ type: "spring", stiffness: 300, damping: 20 }}
                >
                  {/* Animated gradient overlay */}
                  <motion.div
                    className="absolute inset-0 bg-gradient-to-br from-transparent to-gray-900 opacity-0"
                    animate={{ opacity: hoveredCard === resource.name ? 0.3 : 0 }}
                    transition={{ duration: 0.3 }}
                  />
                  
                  <div className="relative z-10">
                    <div className="flex justify-between items-start mb-4">
                      <h3 className="text-xl font-semibold text-white group-hover:text-gray-200 transition-colors">
                        {resource.name}
                      </h3>
                      <span className="text-xs bg-black text-gray-600 px-2 py-1 border border-gray-800">
                        {resource.type}
                      </span>
                    </div>
                    <p className="text-gray-400 mb-4 group-hover:text-gray-300 transition-colors">
                      {resource.description}
                    </p>
                    <div className="flex flex-wrap gap-2 mb-4">
                      {resource.tags.map((tag) => (
                        <motion.span 
                          key={tag}
                          className="text-xs bg-black text-gray-600 px-2 py-1 border border-gray-900"
                          whileHover={{ scale: 1.1 }}
                        >
                          {tag}
                        </motion.span>
                      ))}
                    </div>
                    <motion.div 
                      className="flex items-center gap-2 text-gray-500 group-hover:text-white transition-colors"
                      animate={{ x: hoveredCard === resource.name ? 5 : 0 }}
                      transition={{ type: "spring", stiffness: 300 }}
                    >
                      <span className="text-sm">Visit Website</span>
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
        className="py-12 px-4 border-t border-gray-900 mt-20"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6, delay: 0.4 }}
      >
        <div className="max-w-6xl mx-auto text-center">
          <p className="text-gray-600">Buffalo Projects – Your entrepreneurial resource hub</p>
          <p className="text-gray-700 text-sm mt-2">Know a resource we should add? Contact us</p>
        </div>
      </motion.footer>
    </div>
  );
};

export default Resources;