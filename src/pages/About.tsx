import { useNavigate } from 'react-router-dom';
import { PlatformNav } from '../components/navigation/PlatformNav';

const About = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-white">
      {/* Unified Navigation */}
      <PlatformNav theme="light" variant="full" />

      {/* Main Content - adjusted for nav height */}
      <div className="pt-14">
        {/* Hero Section */}
        <section className="px-6 py-20">
          <div className="max-w-4xl mx-auto text-center">
            <h1 className="text-5xl font-bold text-zinc-900 mb-6">
              Your Persistent Workspace for
              <span className="text-blue-600"> Entrepreneurial Ideas</span>
            </h1>
            <p className="text-xl text-zinc-600 mb-12 leading-relaxed">
              Buffalo Projects is where your business ideas live, evolve, and grow.
              Never lose context on your entrepreneurial journey again.
            </p>

            {/* Simple stats */}
            <div className="grid grid-cols-3 gap-8 mb-16">
              <div className="text-center">
                <div className="text-3xl font-bold text-zinc-900 mb-2">500+</div>
                <div className="text-sm text-zinc-600">Active Projects</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-zinc-900 mb-2">10K+</div>
                <div className="text-sm text-zinc-600">Pivots Tracked</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-zinc-900 mb-2">99%</div>
                <div className="text-sm text-zinc-600">Context Retained</div>
              </div>
            </div>
          </div>
        </section>

        {/* What We Do */}
        <section className="px-6 py-16 bg-zinc-50">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-3xl font-bold text-zinc-900 mb-4">Built for How You Actually Work</h2>
              <p className="text-lg text-zinc-600">Simple tools that understand the entrepreneurial process</p>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
              <div className="bg-white p-8 rounded-xl border border-zinc-200">
                <div className="text-3xl mb-4">🧠</div>
                <h3 className="text-xl font-semibold text-zinc-900 mb-3">Never Lose Context</h3>
                <p className="text-zinc-600">
                  Your ideas evolve. We remember every iteration, every pivot, every breakthrough moment.
                </p>
              </div>

              <div className="bg-white p-8 rounded-xl border border-zinc-200">
                <div className="text-3xl mb-4">🚀</div>
                <h3 className="text-xl font-semibold text-zinc-900 mb-3">Built for Builders</h3>
                <p className="text-zinc-600">
                  From garage to IPO, we&apos;re the persistent workspace that scales with your ambition.
                </p>
              </div>

              <div className="bg-white p-8 rounded-xl border border-zinc-200">
                <div className="text-3xl mb-4">🦬</div>
                <h3 className="text-xl font-semibold text-zinc-900 mb-3">Buffalo Strong</h3>
                <p className="text-zinc-600">
                  Celebrating the grit, creativity, and community that makes Buffalo's startup scene unique.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Creator Story - Simplified */}
        <section className="px-6 py-16">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-12">
              <h2 className="text-3xl font-bold text-zinc-900 mb-4">Built by Students, for Students</h2>
            </div>

            <div className="grid md:grid-cols-2 gap-12 items-center">
              <div className="text-center">
                <div className="w-24 h-24 bg-blue-600 rounded-full flex items-center justify-center text-2xl font-bold text-white mx-auto mb-4">
                  JR
                </div>
                <h3 className="text-xl font-semibold text-zinc-900 mb-2">Jacob Rhinehart</h3>
                <p className="text-zinc-600 mb-4">University at Buffalo Student</p>
                <div className="bg-zinc-50 p-6 rounded-lg border border-zinc-200">
                  <p className="text-zinc-700 italic">
                    "I kept losing context on my projects. Six months later, I couldn't remember
                    why I made certain decisions or what I was thinking when I pivoted."
                  </p>
                </div>
              </div>

              <div className="space-y-6">
                <div>
                  <h4 className="text-lg font-semibold text-zinc-900 mb-3">The Problem</h4>
                  <ul className="space-y-2 text-zinc-600">
                    <li>• Business ideas evolve across semesters and breaks</li>
                    <li>• Losing track of why decisions were made</li>
                    <li>• No persistent workspace that remembers context</li>
                    <li>• Existing tools don&apos;t understand the student journey</li>
                  </ul>
                </div>

                <div>
                  <h4 className="text-lg font-semibold text-zinc-900 mb-3">The Solution</h4>
                  <ul className="space-y-2 text-zinc-600">
                    <li>• Remember every iteration and pivot automatically</li>
                    <li>• No accounts needed - just grab your code and go</li>
                    <li>• Built for the way students actually work</li>
                    <li>• Your entrepreneurial memory, persistent across years</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Buffalo Connection */}
        <section className="px-6 py-16 bg-zinc-50">
          <div className="max-w-4xl mx-auto text-center">
            <h2 className="text-3xl font-bold text-zinc-900 mb-6">Made in Buffalo</h2>
            <p className="text-lg text-zinc-600 mb-12">
              From the city that brought you wings, we&apos;re bringing you wings for your startup.
              Built by Buffalo entrepreneurs, for Buffalo entrepreneurs.
            </p>

            <div className="grid md:grid-cols-2 gap-8 text-left">
              <div>
                <h3 className="text-xl font-semibold text-zinc-900 mb-4">Why Buffalo?</h3>
                <ul className="space-y-3 text-zinc-600">
                  <li>• World-class talent from UB and local colleges</li>
                  <li>• Growing tech scene with 43North leading the charge</li>
                  <li>• Affordable living meets ambitious thinking</li>
                  <li>• Community that celebrates builders and dreamers</li>
                </ul>
              </div>

              <div>
                <h3 className="text-xl font-semibold text-zinc-900 mb-4">Join the Movement</h3>
                <p className="text-zinc-600 mb-6">
                  Whether you&apos;re a student with an idea, a founder finding product-market fit,
                  or a serial entrepreneur on your next venture, Buffalo Projects is your home base.
                </p>
                <button
                  onClick={() => navigate('/workspace/new')}
                  className="px-6 py-3 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Start Your Journey
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Simple CTA */}
        <section className="px-6 py-20">
          <div className="max-w-3xl mx-auto text-center">
            <h2 className="text-4xl font-bold text-zinc-900 mb-6">Ready to Build?</h2>
            <p className="text-xl text-zinc-600 mb-8">
              Your context is waiting. Your journey starts here.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <button
                onClick={() => navigate('/workspace/new')}
                className="px-8 py-3 bg-zinc-900 text-white font-medium rounded-lg hover:bg-zinc-800 transition-colors"
              >
                Create Project
              </button>
              <button
                onClick={() => navigate('/projects')}
                className="px-8 py-3 border border-zinc-300 text-zinc-700 font-medium rounded-lg hover:bg-zinc-50 transition-colors"
              >
                Explore Projects
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default About;