import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ProjectService } from "../services/projectService";
// import { useAuthStore } from '../stores/authStore';
import InteractiveBMCDemo from "../components/landing/InteractiveBMCDemo";
import FeatureShowcase from "../components/landing/FeatureShowcase";
import { PlatformNav } from "../components/navigation/PlatformNav";
import ProjectCard from "../components/projects/ProjectCard";
import { Button } from "../components/ui/Button";
import type { Workspace } from "../types";

const Landing = () => {
  const navigate = useNavigate();
  // const { user, isAuthenticated } = useAuthStore();
  const [projectCode, setProjectCode] = useState("");
  const [showCodeInput, setShowCodeInput] = useState(false);
  const [error, setError] = useState("");
  const [publicProjects, setPublicProjects] = useState<Workspace[]>([]);

  // Load public projects (without creating new ones)
  useEffect(() => {
    // Don't auto-create projects - just load existing ones
    const projects = ProjectService.getPublicWorkspaces(6); // Limit to 6 for display
    setPublicProjects(projects);
  }, []);

  const handleCodeSubmit = () => {
    if (!projectCode.trim()) {
      setError("Enter a project code");
      return;
    }
    if (!ProjectService.validateProjectCode(projectCode)) {
      setError("Invalid format (BUF-XXXX)");
      return;
    }
    navigate(`/workspace/${projectCode}`);
  };

  // const _recentProjects = ProjectService.getRecentProjects();

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Unified Navigation */}
      <PlatformNav theme="dark" variant="full" />

      {/* Main content - adjusted for nav height */}
      <div className="pt-14">
        {/* Hero with Interactive Demo as centerpiece */}
        <section className="min-h-[calc(100vh-4rem)] py-8 px-6">
          <div className="max-w-7xl mx-auto">
            {/* Compact header */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="text-center mb-8"
            >
              {/* Concise, powerful value prop */}
              <h1 className="text-3xl md:text-4xl font-bold mb-3 tracking-tight bg-gradient-to-b from-white to-zinc-400 bg-clip-text text-transparent">
                Build Your Business Model in Real-Time
              </h1>
              <p className="text-base text-zinc-400 max-w-xl mx-auto">
                Watch your idea come to life with Buffalo's smart workspace
              </p>
            </motion.div>

            {/* Interactive Demo - THE CENTERPIECE */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.2 }}
            >
              <InteractiveBMCDemo
                onUpgrade={() => navigate("/workspace/new")}
              />
            </motion.div>

            {/* Simplified access options below demo */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.8 }}
              className="mt-12 text-center"
            >
              <div className="flex flex-wrap items-center justify-center gap-4">
                {/* Code entry inline */}
                {!showCodeInput ? (
                  <Button
                    onClick={() => setShowCodeInput(true)}
                    variant="ghost"
                    size="sm"
                    className="text-sm text-zinc-400 hover:text-white"
                  >
                    Have a project code? →
                  </Button>
                ) : (
                  <div className="inline-flex items-center gap-2">
                    <input
                      type="text"
                      value={projectCode}
                      onChange={(e) => {
                        setProjectCode(e.target.value.toUpperCase());
                        setError("");
                      }}
                      onKeyPress={(e) =>
                        e.key === "Enter" && handleCodeSubmit()
                      }
                      placeholder="BUF-XXXX"
                      className="px-3 py-2 bg-white/5 border border-white/10 rounded-lg font-mono text-sm focus:outline-none focus:border-white/20 w-32"
                      maxLength={8}
                    />
                    <Button
                      onClick={handleCodeSubmit}
                      variant="outline"
                      size="sm"
                    >
                      Go
                    </Button>
                    <Button
                      onClick={() => {
                        setShowCodeInput(false);
                        setProjectCode("");
                        setError("");
                      }}
                      variant="ghost"
                      size="sm"
                    >
                      ✕
                    </Button>
                  </div>
                )}

                <span className="text-zinc-700">•</span>

                <Button
                  onClick={() => navigate("/projects")}
                  variant="ghost"
                  size="sm"
                  className="text-sm text-zinc-400 hover:text-white"
                >
                  Browse public projects
                </Button>
              </div>
              {error && <p className="text-red-500 text-xs mt-2">{error}</p>}
            </motion.div>
          </div>
        </section>

        {/* Feature Showcase - Reveal ALL Platform Capabilities */}
        <FeatureShowcase />

        {/* Public Projects with refined styling */}
        <section className="section-primary border-t border-white/5">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-20">
              <h2 className="text-3xl font-bold mb-4 bg-gradient-to-b from-white to-zinc-400 bg-clip-text text-transparent">
                Public Projects
              </h2>
              <p className="text-zinc-400 text-lg">
                Discover what Buffalo entrepreneurs are building
              </p>
            </div>

            {publicProjects.length > 0 ? (
              <>
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
                  {publicProjects.map((project, index) => (
                    <ProjectCard
                      key={project.code}
                      workspace={project}
                      index={index}
                    />
                  ))}
                </div>

                <div className="text-center">
                  <Button
                    onClick={() => navigate("/projects")}
                    variant="outline"
                    size="lg"
                    className="bg-white/5 backdrop-blur-sm border-white/10 hover:bg-white/10 hover:border-white/20"
                  >
                    View All Projects →
                  </Button>
                </div>
              </>
            ) : (
              <div className="text-center">
                <div className="inline-block p-12 rounded-lg border border-zinc-900">
                  <div className="text-zinc-400 text-sm mb-2">
                    No Public Projects Yet
                  </div>
                  <p className="text-zinc-400 text-sm max-w-md">
                    Be the first to share your project with the Buffalo
                    entrepreneurial community!
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Featured with Apple-style cards */}
        <section className="section-secondary border-t border-white/5">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-20">
              <h2 className="text-3xl font-bold mb-4 bg-gradient-to-b from-white to-zinc-400 bg-clip-text text-transparent">
                Featured Buffalo Resources
              </h2>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
              {[
                {
                  name: "43North",
                  desc: "$5M startup competition",
                  url: "https://43north.org",
                },
                {
                  name: "StartUp Buffalo",
                  desc: "Ecosystem connector",
                  url: "https://startupbuffalo.org",
                },
                {
                  name: "Buffalo Partnership",
                  desc: "Chamber of commerce",
                  url: "https://thepartnership.org",
                },
              ].map((item) => (
                <a
                  key={item.name}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group"
                >
                  <div className="p-8 rounded-2xl bg-white/5 backdrop-blur-sm border border-white/10 hover:bg-white/10 hover:border-white/20 transition-all duration-300 hover:shadow-xl hover:shadow-white/5 hover:-translate-y-1">
                    <h3 className="text-lg font-semibold mb-2 group-hover:text-transparent group-hover:bg-clip-text group-hover:bg-gradient-to-r group-hover:from-blue-400 group-hover:to-cyan-400 transition-all duration-300">
                      {item.name}
                    </h3>
                    <p className="text-sm text-zinc-400 mb-4">{item.desc}</p>
                    <span className="inline-flex items-center gap-1 text-xs text-zinc-400 group-hover:text-zinc-300 transition-all duration-300 group-hover:gap-2">
                      Visit{" "}
                      <span className="transition-all duration-300">→</span>
                    </span>
                  </div>
                </a>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Refined footer */}
      <footer className="section-footer border-t border-white/5">
        <div className="max-w-6xl mx-auto text-center">
          <p className="text-sm text-zinc-400 tracking-wide">
            Buffalo Projects <span className="text-zinc-400">·</span>{" "}
            Entrepreneurial Resource Hub
          </p>
        </div>
      </footer>
    </div>
  );
};

export default Landing;
