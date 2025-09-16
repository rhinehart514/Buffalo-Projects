import { useNavigate } from 'react-router-dom';
import { motion, useScroll, useTransform } from 'framer-motion';
import { useRef } from 'react';

const HomePage = () => {
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end start"]
  });
  
  const opacity = useTransform(scrollYProgress, [0, 0.5], [1, 0.3]);
  const scale = useTransform(scrollYProgress, [0, 0.5], [1, 0.95]);

  const resourceCategories = [
    {
      title: 'Start Your Business',
      description: 'Essential tools and guides to launch your venture in Buffalo',
      link: '/resources/start',
      resources: ['Business registration', 'Legal structures', 'Permits & licenses', 'Banking setup'],
      gradient: 'from-gray-800 to-gray-900'
    },
    {
      title: 'Funding & Grants',
      description: 'Find capital to grow your business',
      link: '/resources/funding',
      resources: ['Local grants', 'Angel investors', 'Venture capital', 'SBA loans'],
      gradient: 'from-gray-850 to-black'
    },
    {
      title: 'Workspace & Office',
      description: 'Find the perfect space for your business',
      link: '/resources/workspace',
      resources: ['Co-working spaces', 'Incubators', 'Office rentals', 'Virtual offices'],
      gradient: 'from-gray-900 to-gray-950'
    },
    {
      title: 'Networking',
      description: 'Connect with Buffalo\'s entrepreneurial community',
      link: '/resources/networking',
      resources: ['Meetups', 'Professional groups', 'Mentorship programs', 'Events'],
      gradient: 'from-gray-800 to-gray-900'
    },
    {
      title: 'Education & Training',
      description: 'Build skills and knowledge for success',
      link: '/resources/education',
      resources: ['Workshops', 'Online courses', 'Bootcamps', 'Certifications'],
      gradient: 'from-gray-850 to-black'
    },
    {
      title: 'Tools & Services',
      description: 'Essential business tools and local services',
      link: '/resources/tools',
      resources: ['Accounting', 'Marketing', 'Legal services', 'Tech tools'],
      gradient: 'from-gray-900 to-gray-950'
    }
  ];

  const featuredResources = [
    {
      title: '43North',
      description: 'Buffalo\'s $5 million startup competition',
      type: 'Competition',
      url: 'https://www.43north.org/'
    },
    {
      title: 'StartUp Buffalo',
      description: 'Connecting and supporting the startup ecosystem',
      type: 'Community',
      url: 'https://www.startupbuffalo.org/'
    },
    {
      title: 'Buffalo Niagara Partnership',
      description: 'Regional chamber of commerce and business advocacy',
      type: 'Organization',
      url: 'https://www.thepartnership.org/'
    }
  ];

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
        delayChildren: 0.2
      }
    }
  };

  const itemVariants = {
    hidden: { y: 20, opacity: 0 },
    visible: {
      y: 0,
      opacity: 1,
      transition: {
        type: "spring",
        stiffness: 100,
        damping: 10
      }
    }
  };

  const cardHoverVariants = {
    rest: { scale: 1 },
    hover: { 
      scale: 1.02,
      transition: {
        type: "spring",
        stiffness: 400,
        damping: 17
      }
    }
  };

  return (
    <div className="min-h-screen bg-black overflow-x-hidden" ref={containerRef}>
      {/* Hero Section with Parallax */}
      <motion.div 
        style={{ opacity, scale }}
        className="relative min-h-screen flex items-center justify-center"
      >
        {/* Gradient Background */}
        <div className="absolute inset-0 bg-gradient-to-b from-black via-gray-950 to-black" />
        
        {/* Animated Grid Pattern */}
        <motion.div 
          className="absolute inset-0 opacity-10"
          style={{
            backgroundImage: `linear-gradient(to right, #1a1a1a 1px, transparent 1px),
                             linear-gradient(to bottom, #1a1a1a 1px, transparent 1px)`,
            backgroundSize: '50px 50px'
          }}
          animate={{
            backgroundPosition: ['0px 0px', '50px 50px'],
          }}
          transition={{
            duration: 20,
            ease: "linear",
            repeat: Infinity
          }}
        />

        <div className="relative z-10 px-4 py-20 text-center">
          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="max-w-5xl mx-auto"
          >
            <motion.h1 
              className="text-6xl md:text-8xl font-bold text-white mb-6 tracking-tight"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.1 }}
            >
              Buffalo Projects
            </motion.h1>
            
            <motion.p 
              className="text-xl md:text-2xl text-gray-400 mb-8 font-light"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.2 }}
            >
              Your complete resource hub for starting and growing a business in Buffalo, NY
            </motion.p>
            
            <motion.p 
              className="text-lg text-gray-500 max-w-2xl mx-auto"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.3 }}
            >
              From idea to empire – find everything you need to succeed in Buffalo's 
              thriving entrepreneurial ecosystem
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.4 }}
              className="mt-12"
            >
              <motion.button
                onClick={() => navigate('/resources')}
                className="px-8 py-4 bg-white text-black font-semibold rounded-none hover:bg-gray-200 transition-colors relative overflow-hidden group"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <span className="relative z-10">Explore Resources</span>
                <motion.div
                  className="absolute inset-0 bg-gray-900"
                  initial={{ x: "-100%" }}
                  whileHover={{ x: 0 }}
                  transition={{ type: "tween", ease: "easeInOut", duration: 0.3 }}
                />
                <motion.span
                  className="absolute inset-0 flex items-center justify-center text-white font-semibold opacity-0"
                  whileHover={{ opacity: 1 }}
                  transition={{ duration: 0.3 }}
                >
                  Explore Resources
                </motion.span>
              </motion.button>
            </motion.div>
          </motion.div>
        </div>
      </motion.div>

      {/* Resource Categories Grid */}
      <motion.div 
        className="px-4 py-24 max-w-7xl mx-auto"
        variants={containerVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.2 }}
      >
        <motion.h2 
          variants={itemVariants}
          className="text-4xl md:text-5xl font-bold text-white text-center mb-16"
        >
          Essential Resources
        </motion.h2>
        
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {resourceCategories.map((category, index) => (
            <motion.div
              key={category.title}
              variants={itemVariants}
              whileHover="hover"
              initial="rest"
              animate="rest"
            >
              <motion.div
                variants={cardHoverVariants}
                className={`bg-gradient-to-br ${category.gradient} border border-gray-800 p-8 cursor-pointer group relative overflow-hidden`}
                onClick={() => navigate(category.link)}
              >
                {/* Hover effect overlay */}
                <motion.div
                  className="absolute inset-0 bg-white opacity-0 group-hover:opacity-5 transition-opacity duration-300"
                />
                
                <div className="relative z-10">
                  <h3 className="text-2xl font-semibold text-white mb-3 group-hover:text-gray-200 transition-colors">
                    {category.title}
                  </h3>
                  <p className="text-gray-400 mb-6">
                    {category.description}
                  </p>
                  <div className="space-y-2">
                    {category.resources.slice(0, 3).map((resource, i) => (
                      <motion.div 
                        key={resource}
                        className="text-sm text-gray-500"
                        initial={{ x: -10, opacity: 0 }}
                        whileInView={{ x: 0, opacity: 1 }}
                        transition={{ delay: index * 0.1 + i * 0.05 }}
                      >
                        <span className="inline-block w-1 h-1 bg-gray-600 mr-2" />
                        {resource}
                      </motion.div>
                    ))}
                    {category.resources.length > 3 && (
                      <p className="text-xs text-gray-600 pt-2">
                        +{category.resources.length - 3} more
                      </p>
                    )}
                  </div>
                </div>

                {/* Arrow indicator */}
                <motion.div
                  className="absolute bottom-8 right-8 text-gray-600 group-hover:text-white transition-colors"
                  whileHover={{ x: 5 }}
                  transition={{ type: "spring", stiffness: 300 }}
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                  </svg>
                </motion.div>
              </motion.div>
            </motion.div>
          ))}
        </div>
      </motion.div>

      {/* Featured Resources */}
      <div className="px-4 py-24 bg-gradient-to-b from-black via-gray-950 to-black">
        <div className="max-w-7xl mx-auto">
          <motion.h2 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
            className="text-4xl md:text-5xl font-bold text-white text-center mb-16"
          >
            Featured Buffalo Resources
          </motion.h2>
          
          <div className="grid md:grid-cols-3 gap-6">
            {featuredResources.map((resource, index) => (
              <motion.a
                key={resource.title}
                href={resource.url}
                target="_blank"
                rel="noopener noreferrer"
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: index * 0.1 }}
                viewport={{ once: true }}
                whileHover={{ y: -5 }}
                className="block"
              >
                <motion.div
                  className="bg-gray-900 border border-gray-800 p-8 h-full group relative overflow-hidden"
                  whileHover={{ borderColor: "#fff" }}
                  transition={{ duration: 0.3 }}
                >
                  <div className="flex justify-between items-start mb-4">
                    <h3 className="text-2xl font-semibold text-white group-hover:text-gray-200 transition-colors">
                      {resource.title}
                    </h3>
                    <span className="text-xs bg-black text-gray-400 px-3 py-1 border border-gray-800">
                      {resource.type}
                    </span>
                  </div>
                  <p className="text-gray-400 mb-6">
                    {resource.description}
                  </p>
                  <motion.div 
                    className="flex items-center gap-2 text-gray-500 group-hover:text-white transition-colors"
                    whileHover={{ x: 5 }}
                  >
                    <span className="text-sm">Visit Website</span>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                  </motion.div>
                </motion.div>
              </motion.a>
            ))}
          </div>
        </div>
      </div>

      {/* Quick Links */}
      <motion.div 
        className="px-4 py-24"
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        transition={{ duration: 0.8 }}
        viewport={{ once: true }}
      >
        <div className="max-w-5xl mx-auto text-center">
          <h2 className="text-4xl font-bold text-white mb-12">
            Quick Resources
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { name: 'SBA Buffalo', url: 'https://www.sba.gov/offices/district/ny/buffalo' },
              { name: 'Empire State Dev', url: 'https://esd.ny.gov/regions/western-new-york' },
              { name: 'SCORE Mentors', url: 'https://www.score.org/buffalo' },
              { name: 'Buffalo Business First', url: 'https://buffalobusiness.org/' }
            ].map((link, index) => (
              <motion.a
                key={link.name}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-gray-950 border border-gray-900 p-6 hover:border-gray-700 transition-all group"
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                transition={{ delay: index * 0.05 }}
                viewport={{ once: true }}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <p className="text-white font-medium group-hover:text-gray-300 transition-colors">
                  {link.name}
                </p>
              </motion.a>
            ))}
          </div>
        </div>
      </motion.div>

      {/* CTA Section */}
      <motion.div 
        className="px-4 py-32 text-center bg-gradient-to-b from-black to-gray-950"
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        transition={{ duration: 0.8 }}
        viewport={{ once: true }}
      >
        <motion.h2 
          className="text-5xl md:text-6xl font-bold text-white mb-6"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          viewport={{ once: true }}
        >
          Buffalo is Building
        </motion.h2>
        <motion.p 
          className="text-xl text-gray-400 mb-12 max-w-2xl mx-auto"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          viewport={{ once: true }}
        >
          Join thousands of entrepreneurs who are transforming Buffalo's economy
        </motion.p>
        <motion.div 
          className="flex gap-4 justify-center"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          viewport={{ once: true }}
        >
          <motion.button
            onClick={() => navigate('/resources')}
            className="px-8 py-3 bg-white text-black font-semibold hover:bg-gray-200 transition-colors"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            Browse All Resources
          </motion.button>
          <motion.button
            onClick={() => navigate('/about')}
            className="px-8 py-3 bg-transparent text-white border border-gray-700 hover:border-white transition-colors"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            About Buffalo Projects
          </motion.button>
        </motion.div>
      </motion.div>

      {/* Footer */}
      <footer className="py-12 px-4 border-t border-gray-900">
        <div className="max-w-6xl mx-auto text-center">
          <p className="text-gray-600">Buffalo Projects – Your entrepreneurial resource hub</p>
          <p className="text-gray-700 text-sm mt-2">Supporting Buffalo's startup ecosystem</p>
        </div>
      </footer>
    </div>
  );
};

export default HomePage;