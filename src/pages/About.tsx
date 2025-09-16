import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';

const About = () => {
  const navigate = useNavigate();

  const stats = [
    { number: '500+', label: 'Projects Started', color: 'from-blue-500 to-cyan-500' },
    { number: '1,200+', label: 'Pivots Tracked', color: 'from-purple-500 to-pink-500' },
    { number: '50+', label: 'Public Projects', color: 'from-green-500 to-emerald-500' },
    { number: '∞', label: 'Possibilities', color: 'from-orange-500 to-red-500' },
  ];

  const values = [
    {
      title: 'Persistence Over Perfection',
      description: 'Your project lives here. Come back anytime, pick up where you left off.',
      icon: '🎯',
    },
    {
      title: 'Learn Through Pivots',
      description: 'Every change is a learning opportunity. We track your evolution.',
      icon: '🔄',
    },
    {
      title: 'Community First',
      description: 'Built for Buffalo entrepreneurs, by Buffalo entrepreneurs.',
      icon: '🤝',
    },
    {
      title: 'Zero Friction',
      description: 'No accounts, no passwords. Just a simple code to access your work.',
      icon: '🚀',
    },
  ];

  const team = [
    {
      name: 'Built by the Community',
      role: 'For the Community',
      description: 'Buffalo Projects is a collaborative effort by local entrepreneurs who understand the journey.',
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-900 via-gray-800 to-gray-900">
      {/* Navigation */}
      <nav className="p-6">
        <button
          onClick={() => navigate('/')}
          className="text-gray-400 hover:text-white transition-colors flex items-center gap-2"
        >
          ← Back to Home
        </button>
      </nav>

      {/* Hero Section */}
      <motion.div 
        initial={{ opacity: 0, y: 50 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8 }}
        className="px-4 py-20 text-center"
      >
        <h1 className="text-5xl md:text-7xl font-bold text-white mb-6">
          About Buffalo Projects
        </h1>
        <p className="text-xl md:text-2xl text-gray-300 max-w-3xl mx-auto">
          Where Buffalo's entrepreneurial ideas become persistent workspaces
        </p>
      </motion.div>

      {/* Mission Section */}
      <motion.section 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.2, duration: 0.8 }}
        className="px-4 py-20 max-w-6xl mx-auto"
      >
        <div className="bg-gray-800 rounded-2xl p-12 text-center">
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-6">Our Mission</h2>
          <p className="text-xl text-gray-300 leading-relaxed max-w-4xl mx-auto">
            We solve the problem of students and aspiring entrepreneurs losing momentum between learning sessions 
            by providing continuity through a simple code-based access system. Your project lives here - 
            come back anytime with your code, pick up where you left off.
          </p>
        </div>
      </motion.section>

      {/* Stats Section */}
      <section className="px-4 py-20">
        <div className="max-w-6xl mx-auto grid md:grid-cols-4 gap-6">
          {stats.map((stat, index) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.3 + index * 0.1, duration: 0.5 }}
              className={`bg-gradient-to-br ${stat.color} rounded-xl p-8 text-center transform hover:scale-105 transition-transform`}
            >
              <div className="text-4xl md:text-5xl font-bold text-white mb-2">
                {stat.number}
              </div>
              <div className="text-white/80 font-medium">
                {stat.label}
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Values Section */}
      <section className="px-4 py-20 bg-gray-800/50">
        <div className="max-w-6xl mx-auto">
          <motion.h2 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
            className="text-3xl md:text-4xl font-bold text-white text-center mb-12"
          >
            Our Values
          </motion.h2>
          <div className="grid md:grid-cols-2 gap-8">
            {values.map((value, index) => (
              <motion.div
                key={value.title}
                initial={{ opacity: 0, x: index % 2 === 0 ? -20 : 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.6 + index * 0.1 }}
                className="bg-gray-900 rounded-lg p-8 hover:bg-gray-800 transition-colors"
              >
                <div className="text-4xl mb-4">{value.icon}</div>
                <h3 className="text-xl font-semibold text-white mb-3">
                  {value.title}
                </h3>
                <p className="text-gray-400">
                  {value.description}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Story Section */}
      <motion.section 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.8 }}
        className="px-4 py-20"
      >
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-8">
            The Buffalo Story
          </h2>
          <div className="text-lg text-gray-300 space-y-4 text-left">
            <p>
              Buffalo Projects was born from a simple observation: too many great ideas die in the gap 
              between inspiration and implementation. Students leave class excited about their business 
              idea, but by next week, they've lost the thread.
            </p>
            <p>
              We built this platform to be the persistent workspace where ideas can grow over time. 
              No complex accounts, no barriers to entry - just a simple code that lets you return to 
              your work whenever inspiration strikes.
            </p>
            <p>
              By tracking pivots and providing tools like the Business Model Canvas, we help entrepreneurs 
              see their journey not as a series of failures, but as an evolution toward success.
            </p>
          </div>
        </div>
      </motion.section>

      {/* Team Section */}
      <section className="px-4 py-20 bg-gray-800/50">
        <div className="max-w-6xl mx-auto text-center">
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-12">
            The Team
          </h2>
          {team.map((member) => (
            <motion.div
              key={member.name}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.9 }}
              className="bg-gray-900 rounded-lg p-8 max-w-2xl mx-auto"
            >
              <h3 className="text-2xl font-semibold text-white mb-2">
                {member.name}
              </h3>
              <p className="text-blue-400 mb-4">{member.role}</p>
              <p className="text-gray-400">{member.description}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* CTA Section */}
      <motion.section 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1 }}
        className="px-4 py-20 text-center"
      >
        <h2 className="text-3xl md:text-4xl font-bold text-white mb-6">
          Ready to Start Your Journey?
        </h2>
        <p className="text-xl text-gray-400 mb-8 max-w-2xl mx-auto">
          Join hundreds of Buffalo entrepreneurs who are building their ideas here.
        </p>
        <button
          onClick={() => navigate('/')}
          className="px-8 py-4 bg-blue-600 text-white rounded-lg text-lg font-semibold hover:bg-blue-700 transition-colors"
        >
          Start Your Project
        </button>
      </motion.section>

      {/* Footer */}
      <footer className="py-8 px-4 border-t border-gray-700">
        <div className="max-w-6xl mx-auto text-center text-gray-400">
          <p>© 2024 Buffalo Projects. Made with ❤️ in Buffalo, NY</p>
        </div>
      </footer>
    </div>
  );
};

export default About;