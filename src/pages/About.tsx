import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';

const About = () => {
  const navigate = useNavigate();

  const stats = [
    { number: '500+', label: 'Active Projects', color: 'from-[#0070f3] to-[#00d4ff]' },
    { number: '50+', label: 'Mentors', color: 'from-[#7c3aed] to-[#9333ea]' },
    { number: '15+', label: 'Partner Organizations', color: 'from-[#00d924] to-[#00ff88]' },
    { number: '1000+', label: 'Community Members', color: 'from-[#f59e0b] to-[#ff6b35]' },
  ];

  const values = [
    {
      icon: '🚀',
      title: 'Build in Public',
      description: 'Share your journey, get feedback, and inspire others through transparent development.'
    },
    {
      icon: '🤝',
      title: 'Community First',
      description: 'Success comes from supporting each other. Upvote, endorse, and mentor your peers.'
    },
    {
      icon: '💡',
      title: 'Learn by Doing',
      description: 'Real entrepreneurship happens through action. Start building, start learning.'
    },
    {
      icon: '🌱',
      title: 'Grow Together',
      description: 'Your success lifts the entire Buffalo ecosystem. We rise together.'
    }
  ];

  const team = [
    {
      name: 'Sarah Chen',
      role: 'Founder & CEO',
      bio: 'Serial entrepreneur, 3x founder, passionate about Buffalo\'s startup ecosystem.',
      image: '👤'
    },
    {
      name: 'Michael Rodriguez',
      role: 'Head of Community',
      bio: 'Building bridges between students, mentors, and the Buffalo business community.',
      image: '👤'
    },
    {
      name: 'Dr. Emily Watson',
      role: 'Education Director',
      bio: 'Connecting academic innovation with real-world entrepreneurship.',
      image: '👤'
    }
  ];

  return (
    <div className="min-h-screen bg-[#000000]">
      {/* Header */}
      <header className="border-b border-[#262626] bg-[#000000]/95 backdrop-blur-sm sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-4">
              <button
                onClick={() => navigate('/')}
                className="flex items-center space-x-2 text-[#737373] hover:text-white transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                <span>Back</span>
              </button>
              <div className="w-px h-6 bg-[#262626]"></div>
              <h1 className="text-xl font-semibold text-white">About Buffalo Projects</h1>
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-20 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <h1 className="text-5xl md:text-7xl font-bold text-white mb-6 bg-gradient-to-r from-[#0070f3] to-[#00d4ff] bg-clip-text text-transparent">
              Building Buffalo's Future
            </h1>
            <p className="text-xl text-[#a3a3a3] max-w-2xl mx-auto mb-8">
              We're creating the central hub for Buffalo's entrepreneurial ecosystem - 
              where ideas become ventures, students become founders, and community drives success.
            </p>
            <div className="flex flex-wrap gap-4 justify-center">
              <Button variant="primary" onClick={() => navigate('/workspace/new')}>
                Start Your Project
              </Button>
              <Button variant="outline" onClick={() => navigate('/projects')}>
                Explore Projects
              </Button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-16 px-4 border-y border-[#262626]">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {stats.map((stat, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: index * 0.1 }}
                className="text-center"
              >
                <div className={`text-4xl font-bold bg-gradient-to-r ${stat.color} bg-clip-text text-transparent mb-2`}>
                  {stat.number}
                </div>
                <div className="text-sm text-[#737373]">{stat.label}</div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Mission Section */}
      <section className="py-20 px-4">
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">Our Mission</h2>
            <p className="text-lg text-[#a3a3a3] max-w-3xl mx-auto">
              To democratize entrepreneurship in Buffalo by providing free, accessible tools and 
              connecting aspiring founders with the resources, mentorship, and community they need to succeed.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-16">
            {values.map((value, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 + index * 0.1 }}
              >
                <Card variant="default">
                  <CardHeader>
                    <div className="text-4xl mb-4">{value.icon}</div>
                    <CardTitle>{value.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-[#a3a3a3]">{value.description}</p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-20 px-4 bg-gradient-to-b from-[#111111] to-[#000000]">
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">How It Works</h2>
            <p className="text-lg text-[#a3a3a3]">Your journey from idea to impact</p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.4 }}
              className="text-center"
            >
              <div className="w-16 h-16 bg-gradient-to-r from-[#0070f3] to-[#00d4ff] rounded-full flex items-center justify-center text-2xl font-bold text-white mx-auto mb-4">
                1
              </div>
              <h3 className="text-xl font-semibold text-white mb-2">Start Building</h3>
              <p className="text-[#a3a3a3]">
                Create your workspace with a unique code. No login required. 
                Use our tools to develop your business model and track progress.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
              className="text-center"
            >
              <div className="w-16 h-16 bg-gradient-to-r from-[#7c3aed] to-[#9333ea] rounded-full flex items-center justify-center text-2xl font-bold text-white mx-auto mb-4">
                2
              </div>
              <h3 className="text-xl font-semibold text-white mb-2">Share & Validate</h3>
              <p className="text-[#a3a3a3]">
                Make your project public to get feedback. Earn community points through 
                upvotes and endorsements from peers and mentors.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.6 }}
              className="text-center"
            >
              <div className="w-16 h-16 bg-gradient-to-r from-[#00d924] to-[#00ff88] rounded-full flex items-center justify-center text-2xl font-bold text-white mx-auto mb-4">
                3
              </div>
              <h3 className="text-xl font-semibold text-white mb-2">Unlock Mentorship</h3>
              <p className="text-[#a3a3a3]">
                With 100+ community points, connect with experienced mentors who can 
                guide your journey from idea to launch.
              </p>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Team Section */}
      <section className="py-20 px-4">
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">Our Team</h2>
            <p className="text-lg text-[#a3a3a3]">Passionate about Buffalo's entrepreneurial future</p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {team.map((member, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 + index * 0.1 }}
              >
                <Card variant="default" className="text-center">
                  <CardHeader>
                    <div className="w-20 h-20 bg-[#262626] rounded-full flex items-center justify-center text-3xl mx-auto mb-4">
                      {member.image}
                    </div>
                    <CardTitle>{member.name}</CardTitle>
                    <CardDescription>{member.role}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-[#a3a3a3]">{member.bio}</p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Community Impact */}
      <section className="py-20 px-4 bg-gradient-to-b from-[#111111] to-[#000000]">
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">Community Impact</h2>
            <p className="text-lg text-[#a3a3a3] max-w-3xl mx-auto">
              Every project, every upvote, every mentorship session strengthens Buffalo's startup ecosystem
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <Card variant="default">
              <CardHeader>
                <div className="text-2xl mb-2">🎓</div>
                <CardTitle className="text-lg">Student Innovation</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-[#a3a3a3]">
                  Bridging the gap between classroom learning and real-world entrepreneurship
                </p>
              </CardContent>
            </Card>

            <Card variant="default">
              <CardHeader>
                <div className="text-2xl mb-2">🌉</div>
                <CardTitle className="text-lg">Network Effects</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-[#a3a3a3]">
                  Connecting founders, mentors, and resources across the Buffalo region
                </p>
              </CardContent>
            </Card>

            <Card variant="default">
              <CardHeader>
                <div className="text-2xl mb-2">📈</div>
                <CardTitle className="text-lg">Economic Growth</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-[#a3a3a3]">
                  Building the next generation of Buffalo-based companies and jobs
                </p>
              </CardContent>
            </Card>

            <Card variant="default">
              <CardHeader>
                <div className="text-2xl mb-2">💡</div>
                <CardTitle className="text-lg">Knowledge Sharing</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-[#a3a3a3]">
                  Learn from failures, celebrate pivots, and share what works
                </p>
              </CardContent>
            </Card>

            <Card variant="default">
              <CardHeader>
                <div className="text-2xl mb-2">🤝</div>
                <CardTitle className="text-lg">Inclusive Access</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-[#a3a3a3]">
                  Free tools and resources for everyone, regardless of background
                </p>
              </CardContent>
            </Card>

            <Card variant="default">
              <CardHeader>
                <div className="text-2xl mb-2">🚀</div>
                <CardTitle className="text-lg">Launch Support</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-[#a3a3a3]">
                  From idea to MVP to market, with community backing every step
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5 }}
          >
            <Card className="bg-gradient-to-r from-[#111111] to-[#1a1a1a] border-[#262626]">
              <CardContent className="py-12">
                <h2 className="text-3xl font-bold text-white mb-4">
                  Ready to Build Something Amazing?
                </h2>
                <p className="text-lg text-[#a3a3a3] mb-8 max-w-2xl mx-auto">
                  Join Buffalo's growing community of entrepreneurs. 
                  Start your project today and be part of the movement.
                </p>
                <div className="flex flex-wrap gap-4 justify-center">
                  <Button 
                    variant="primary" 
                    onClick={() => navigate('/workspace/new')}
                    className="px-8"
                  >
                    Start Building Now
                  </Button>
                  <Button 
                    variant="outline" 
                    onClick={() => navigate('/mentor')}
                    className="px-8"
                  >
                    Become a Mentor
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-4 border-t border-[#262626]">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row items-center justify-between space-y-4 md:space-y-0">
            <div className="text-sm text-[#737373]">
              © 2024 Buffalo Projects. Built with ❤️ in Buffalo, NY
            </div>
            <div className="flex space-x-6 text-sm">
              <button 
                onClick={() => navigate('/resources')}
                className="text-[#737373] hover:text-white transition-colors"
              >
                Resources
              </button>
              <button 
                onClick={() => navigate('/projects')}
                className="text-[#737373] hover:text-white transition-colors"
              >
                Projects
              </button>
              <button 
                onClick={() => navigate('/mentor')}
                className="text-[#737373] hover:text-white transition-colors"
              >
                Mentors
              </button>
              <a 
                href="mailto:hello@buffaloproject.com"
                className="text-[#737373] hover:text-white transition-colors"
              >
                Contact
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default About;