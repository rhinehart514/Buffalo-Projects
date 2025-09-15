import React, { useState } from 'react';
import { buffaloResources } from '../data/buffaloResources';
import { 
  HeroTextReveal,
  CardEntrance,
  FadeInSection,
  StaggerChildren,
  CounterAnimation,
  HoverLift,
  ImageParallax
} from '../components/animations/GSAPVercel';

export const BuffaloResources: React.FC = () => {
  const [activeTab, setActiveTab] = useState('accelerators');

  const tabs = [
    { id: 'accelerators', label: '🚀 Accelerators', count: buffaloResources.accelerators.length },
    { id: 'universities', label: '🎓 Universities', count: buffaloResources.universities.length },
    { id: 'funding', label: '💰 Funding', count: buffaloResources.fundingOpportunities.length },
    { id: 'spaces', label: '🏢 Workspaces', count: buffaloResources.coworkingSpaces.length },
    { id: 'mentorship', label: '🤝 Mentorship', count: buffaloResources.mentorshipPrograms.length },
    { id: 'government', label: '🏛️ Government', count: buffaloResources.governmentResources.length },
    { id: 'events', label: '📅 Events', count: buffaloResources.events.length },
    { id: 'success', label: '⭐ Success Stories', count: buffaloResources.successStories.length }
  ];

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Parallax Background - Buffalo Tech Scene */}
      <div className="fixed inset-0 z-0">
        <ImageParallax
          src="https://images.unsplash.com/photo-1497366216548-37526070297c?q=80&w=2940"
          alt="Buffalo Tech"
          className="absolute inset-0 opacity-[0.08]"
          speed={0.2}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/90 to-black"></div>
      </div>
      
      <div className="relative z-10">
        {/* Header */}
        <header className="border-b border-gray-800 backdrop-blur-sm bg-black/50">
        <div className="container mx-auto px-6 py-4">
          <nav className="flex items-center justify-between">
            <a href="/" className="text-xl font-semibold">Buffalo Projects</a>
            <div className="text-sm text-gray-400">
              Your complete guide to Buffalo's startup ecosystem
            </div>
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <section className="container mx-auto px-6 py-12">
        <div className="max-w-4xl">
          <HeroTextReveal>
            <h1 className="text-5xl font-bold mb-4">
              <span className="hero-line block">Buffalo Startup Resources</span>
            </h1>
          </HeroTextReveal>
          <FadeInSection direction="up">
            <p className="text-xl text-gray-400 mb-8">
              Everything you need to build, fund, and scale your startup in Buffalo. 
              From student resources to million-dollar competitions.
            </p>
          </FadeInSection>
          
          {/* Quick Stats */}
          <StaggerChildren className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            <div className="bg-gray-900 rounded-lg p-4">
              <CounterAnimation value={5} prefix="$" suffix="M+" className="text-2xl font-bold text-blue-500" duration={1.5} />
              <div className="text-sm text-gray-400">43North Prizes</div>
            </div>
            <div className="bg-gray-900 rounded-lg p-4">
              <CounterAnimation value={20} suffix="+" className="text-2xl font-bold text-green-500" duration={1.5} />
              <div className="text-sm text-gray-400">Programs</div>
            </div>
            <div className="bg-gray-900 rounded-lg p-4">
              <CounterAnimation value={4} className="text-2xl font-bold text-purple-500" duration={1.5} />
              <div className="text-sm text-gray-400">Universities</div>
            </div>
            <div className="bg-gray-900 rounded-lg p-4">
              <CounterAnimation value={100} suffix="+" className="text-2xl font-bold text-orange-500" duration={1.5} />
              <div className="text-sm text-gray-400">Events/Year</div>
            </div>
          </StaggerChildren>
        </div>
      </section>

      {/* Tabs Navigation */}
      <section className="container mx-auto px-6">
        <div className="border-b border-gray-800 mb-8">
          <div className="flex flex-wrap gap-2 pb-4">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2 rounded-lg transition-colors ${
                  activeTab === tab.id
                    ? 'bg-white text-black'
                    : 'bg-gray-900 text-gray-400 hover:text-white'
                }`}
              >
                {tab.label} <span className="text-xs opacity-60">({tab.count})</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Content Section */}
      <section className="container mx-auto px-6 pb-20">
        {/* Accelerators */}
        {activeTab === 'accelerators' && (
          <div className="grid gap-6">
            <FadeInSection>
              <div className="mb-6">
                <h2 className="text-3xl font-bold mb-2">Accelerators & Incubators</h2>
                <p className="text-gray-400">World-class programs right here in Buffalo</p>
              </div>
            </FadeInSection>
            <StaggerChildren className="grid gap-6">
              {buffaloResources.accelerators.map((acc, idx) => (
                <HoverLift key={idx}>
                  <div className="border border-gray-800 rounded-lg p-6 hover:border-gray-700 transition-colors">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-2xl font-semibold mb-1">{acc.name}</h3>
                    <span className="text-sm text-blue-500 bg-blue-500/10 px-2 py-1 rounded">
                      {acc.category}
                    </span>
                  </div>
                  {acc.website && (
                    <a 
                      href={acc.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-500 hover:text-blue-400"
                    >
                      Visit →
                    </a>
                  )}
                </div>
                <p className="text-gray-400 mb-4">{acc.description}</p>
                {acc.highlights && (
                  <p className="text-yellow-500 mb-4">⭐ {acc.highlights}</p>
                )}
                <div className="space-y-2">
                  <h4 className="font-semibold">What they offer:</h4>
                  <ul className="grid md:grid-cols-2 gap-2">
                    {acc.offerings.map((offer, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-green-500 mt-1">•</span>
                        <span className="text-gray-400 text-sm">{offer}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                {acc.contact && (
                  <div className="mt-4 pt-4 border-t border-gray-800">
                    <span className="text-sm text-gray-500">Contact: {acc.contact}</span>
                  </div>
                )}
                  </div>
                </HoverLift>
              ))}
            </StaggerChildren>
          </div>
        )}

        {/* Universities */}
        {activeTab === 'universities' && (
          <div className="grid gap-6">
            <div className="mb-6">
              <h2 className="text-3xl font-bold mb-2">University Programs</h2>
              <p className="text-gray-400">Student entrepreneurship resources</p>
            </div>
            {buffaloResources.universities.map((uni, idx) => (
              <CardEntrance
                key={idx}
                delay={idx * 0.1}
                trigger={true}
                className="border border-gray-800 rounded-lg p-6 hover:border-gray-700 transition-colors"
              >
                <h3 className="text-2xl font-semibold mb-2">{uni.name}</h3>
                <p className="text-blue-500 mb-3">{uni.institution}</p>
                <p className="text-gray-400 mb-4">{uni.description}</p>
                {uni.highlights && (
                  <p className="text-yellow-500 mb-4">⭐ {uni.highlights}</p>
                )}
                <div className="space-y-2">
                  <h4 className="font-semibold">Programs & Resources:</h4>
                  <ul className="space-y-1">
                    {uni.offerings.map((offer, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-green-500 mt-1">•</span>
                        <span className="text-gray-400 text-sm">{offer}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                {uni.eligibility && (
                  <div className="mt-4 pt-4 border-t border-gray-800">
                    <span className="text-sm text-gray-500">Eligibility: {uni.eligibility}</span>
                  </div>
                )}
                {uni.website && (
                  <a 
                    href={uni.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block mt-4 text-blue-500 hover:text-blue-400"
                  >
                    Learn more →
                  </a>
                )}
              </CardEntrance>
            ))}
          </div>
        )}

        {/* Funding */}
        {activeTab === 'funding' && (
          <div className="grid gap-6">
            <div className="mb-6">
              <h2 className="text-3xl font-bold mb-2">Funding Opportunities</h2>
              <p className="text-gray-400">From angel investors to state grants</p>
            </div>
            {buffaloResources.fundingOpportunities.map((fund, idx) => (
              <CardEntrance
                key={idx}
                delay={idx * 0.1}
                trigger={true}
                className="border border-gray-800 rounded-lg p-6 hover:border-gray-700 transition-colors"
              >
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-2xl font-semibold mb-1">{fund.name}</h3>
                    <span className="text-sm text-green-500 bg-green-500/10 px-2 py-1 rounded">
                      {fund.category}
                    </span>
                  </div>
                  {fund.investmentRange && (
                    <span className="text-lg font-semibold text-green-500">
                      {fund.investmentRange}
                    </span>
                  )}
                </div>
                <p className="text-gray-400 mb-4">{fund.description}</p>
                {fund.highlights && (
                  <p className="text-yellow-500 mb-4">⭐ {fund.highlights}</p>
                )}
                {fund.programs && (
                  <div className="space-y-2">
                    <h4 className="font-semibold">Programs:</h4>
                    <ul className="grid md:grid-cols-2 gap-2">
                      {fund.programs.map((program, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="text-green-500 mt-1">•</span>
                          <span className="text-gray-400 text-sm">{program}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {fund.sectors && (
                  <div className="mt-4">
                    <span className="text-sm text-gray-500">Focus areas: </span>
                    {fund.sectors.map((sector, i) => (
                      <span key={i} className="text-sm text-gray-400">
                        {sector}{i < fund.sectors.length - 1 ? ', ' : ''}
                      </span>
                    ))}
                  </div>
                )}
                {fund.website && (
                  <a 
                    href={fund.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block mt-4 text-blue-500 hover:text-blue-400"
                  >
                    Apply →
                  </a>
                )}
              </CardEntrance>
            ))}
          </div>
        )}

        {/* Coworking Spaces */}
        {activeTab === 'spaces' && (
          <div className="grid gap-6">
            <div className="mb-6">
              <h2 className="text-3xl font-bold mb-2">Coworking & Office Spaces</h2>
              <p className="text-gray-400">Find your perfect workspace in Buffalo</p>
            </div>
            {buffaloResources.coworkingSpaces.map((space, idx) => (
              <CardEntrance
                key={idx}
                delay={idx * 0.1}
                trigger={true}
                className="border border-gray-800 rounded-lg p-6 hover:border-gray-700 transition-colors"
              >
                <h3 className="text-2xl font-semibold mb-2">{space.name}</h3>
                <p className="text-gray-400 mb-2">{space.description}</p>
                <p className="text-blue-500 mb-4">📍 {space.location}</p>
                {space.highlights && (
                  <p className="text-yellow-500 mb-4">⭐ {space.highlights}</p>
                )}
                <div className="grid md:grid-cols-2 gap-2">
                  {space.offerings.map((offer, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <span className="text-green-500 mt-1">✓</span>
                      <span className="text-gray-400 text-sm">{offer}</span>
                    </div>
                  ))}
                </div>
                {space.website && (
                  <a 
                    href={space.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block mt-4 text-blue-500 hover:text-blue-400"
                  >
                    Visit website →
                  </a>
                )}
              </CardEntrance>
            ))}
          </div>
        )}

        {/* Mentorship */}
        {activeTab === 'mentorship' && (
          <div className="grid gap-6">
            <div className="mb-6">
              <h2 className="text-3xl font-bold mb-2">Mentorship Programs</h2>
              <p className="text-gray-400">Connect with experienced entrepreneurs</p>
            </div>
            {buffaloResources.mentorshipPrograms.map((program, idx) => (
              <CardEntrance
                key={idx}
                delay={idx * 0.1}
                trigger={true}
                className="border border-gray-800 rounded-lg p-6 hover:border-gray-700 transition-colors"
              >
                <h3 className="text-2xl font-semibold mb-2">{program.name}</h3>
                <p className="text-gray-400 mb-4">{program.description}</p>
                {program.cost && (
                  <p className="text-green-500 mb-4">💚 {program.cost}</p>
                )}
                {program.requirements && (
                  <p className="text-yellow-500 mb-4">Requirements: {program.requirements}</p>
                )}
                <div className="space-y-1">
                  {program.offerings.map((offer, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <span className="text-blue-500 mt-1">•</span>
                      <span className="text-gray-400 text-sm">{offer}</span>
                    </div>
                  ))}
                </div>
                {program.website && (
                  <a 
                    href={program.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block mt-4 text-blue-500 hover:text-blue-400"
                  >
                    Learn more →
                  </a>
                )}
              </CardEntrance>
            ))}
          </div>
        )}

        {/* Government Resources */}
        {activeTab === 'government' && (
          <div className="grid gap-6">
            <div className="mb-6">
              <h2 className="text-3xl font-bold mb-2">Government Support</h2>
              <p className="text-gray-400">City, county, and state programs</p>
            </div>
            {buffaloResources.governmentResources.map((gov, idx) => (
              <CardEntrance
                key={idx}
                delay={idx * 0.1}
                trigger={true}
                className="border border-gray-800 rounded-lg p-6 hover:border-gray-700 transition-colors"
              >
                <h3 className="text-2xl font-semibold mb-2">{gov.name}</h3>
                <p className="text-blue-500 mb-3">{gov.organization}</p>
                <p className="text-gray-400 mb-4">{gov.description}</p>
                <div className="grid md:grid-cols-2 gap-2">
                  {gov.offerings.map((offer, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <span className="text-green-500 mt-1">•</span>
                      <span className="text-gray-400 text-sm">{offer}</span>
                    </div>
                  ))}
                </div>
                {gov.website && (
                  <a 
                    href={gov.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block mt-4 text-blue-500 hover:text-blue-400"
                  >
                    Visit website →
                  </a>
                )}
              </CardEntrance>
            ))}
          </div>
        )}

        {/* Events */}
        {activeTab === 'events' && (
          <div className="grid gap-6">
            <div className="mb-6">
              <h2 className="text-3xl font-bold mb-2">Startup Events</h2>
              <p className="text-gray-400">Network, learn, and grow</p>
            </div>
            {buffaloResources.events.map((event, idx) => (
              <CardEntrance
                key={idx}
                delay={idx * 0.1}
                trigger={true}
                className="border border-gray-800 rounded-lg p-6 hover:border-gray-700 transition-colors"
              >
                <div className="flex justify-between items-start mb-4">
                  <h3 className="text-2xl font-semibold">{event.name}</h3>
                  <span className="text-sm text-purple-500 bg-purple-500/10 px-2 py-1 rounded">
                    {event.frequency}
                  </span>
                </div>
                <p className="text-gray-400 mb-4">{event.description}</p>
                {event.when && (
                  <p className="text-blue-500 mb-2">📅 {event.when}</p>
                )}
                {event.cost && (
                  <p className="text-green-500 mb-2">💚 {event.cost}</p>
                )}
                {event.offerings && (
                  <div className="grid md:grid-cols-2 gap-2 mt-4">
                    {event.offerings.map((offer, i) => (
                      <div key={i} className="flex items-start gap-2">
                        <span className="text-green-500 mt-1">•</span>
                        <span className="text-gray-400 text-sm">{offer}</span>
                      </div>
                    ))}
                  </div>
                )}
                {event.website && (
                  <a 
                    href={event.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block mt-4 text-blue-500 hover:text-blue-400"
                  >
                    Learn more →
                  </a>
                )}
              </CardEntrance>
            ))}
          </div>
        )}

        {/* Success Stories */}
        {activeTab === 'success' && (
          <div className="grid gap-6">
            <div className="mb-6">
              <h2 className="text-3xl font-bold mb-2">Buffalo Success Stories</h2>
              <p className="text-gray-400">Learn from those who made it</p>
            </div>
            {buffaloResources.successStories.map((story, idx) => (
              <CardEntrance
                key={idx}
                delay={idx * 0.1}
                trigger={true}
                className="border border-gray-800 rounded-lg p-6 hover:border-gray-700 transition-colors bg-gradient-to-r from-gray-900 to-transparent"
              >
                <div className="flex justify-between items-start mb-4">
                  <h3 className="text-2xl font-semibold">{story.company}</h3>
                  <span className="text-sm text-gray-500">Founded {story.founded}</span>
                </div>
                <p className="text-yellow-500 mb-3 text-lg">🏆 {story.achievement}</p>
                <p className="text-blue-500 mb-3">Sector: {story.sector}</p>
                <div className="pt-4 border-t border-gray-800">
                  <p className="text-gray-400">
                    <span className="font-semibold">Key Lesson:</span> {story.lesson}
                  </p>
                </div>
              </CardEntrance>
            ))}
          </div>
        )}
      </section>

      {/* CTA Section */}
      <section className="border-t border-gray-800">
        <div className="container mx-auto px-6 py-16 text-center">
          <h2 className="text-3xl font-bold mb-4">
            Ready to Join Buffalo's Startup Scene?
          </h2>
          <p className="text-xl text-gray-400 mb-8 max-w-2xl mx-auto">
            Start building your startup with Buffalo Projects and leverage all these amazing local resources.
          </p>
          <div className="flex gap-4 justify-center">
            <a
              href="/"
              className="px-8 py-3 bg-white text-black font-medium rounded-md hover:bg-gray-200 transition-colors"
            >
              Start Your Project
            </a>
            <a
              href="mailto:resources@buffaloproject.com"
              className="px-8 py-3 border border-gray-700 text-white font-medium rounded-md hover:bg-gray-900 transition-colors"
            >
              Suggest a Resource
            </a>
          </div>
        </div>
      </section>
      </div>
    </div>
  );
};