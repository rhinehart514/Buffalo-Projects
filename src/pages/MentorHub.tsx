import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../components/ui/Card";
import {
  MentorService,
  type Mentor,
  type MentorProfile,
} from "../services/mentorService";
import { ProjectService } from "../services/projectService";
import { logger } from "../utils/logger";

const MentorHub = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<
    "browse" | "register" | "dashboard"
  >("browse");
  const [mentors, setMentors] = useState<Mentor[]>([]);
  const [myProfile, setMyProfile] = useState<MentorProfile | null>(null);
  const [_projectProgress, setProjectProgress] = useState(0);
  const [unlockPoints, setUnlockPoints] = useState(0);
  const [loading, setLoading] = useState(true);
  const [_error, _setError] = useState<string>("");

  // Form states for registration
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    expertise: [] as string[],
    experience: "",
    availability: "weekly" as "daily" | "weekly" | "monthly",
    visibility: "selective" as "public" | "selective" | "private",
    bio: "",
    linkedin: "",
    calendlyLink: "",
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      // Load available mentors
      const availableMentors = MentorService.getAvailableMentors();
      setMentors(availableMentors);

      // Check if user is already a mentor
      const profile = MentorService.getCurrentMentorProfile();
      if (profile) {
        setMyProfile(profile);
        setActiveTab("dashboard");
      }

      // Calculate user's unlock points based on their projects
      const points = calculateUserPoints();
      setUnlockPoints(points);

      // Get overall project progress
      const projects = ProjectService.getAllWorkspaces();
      if (projects.length > 0) {
        const avgProgress =
          projects.reduce((sum, p) => {
            const status = ProjectService.getWorkflowStatus(p.code);
            // Calculate overall progress based on status
            const overallProgress = status
              ? (status.hasBusinessModel ? 25 : 0) +
                (status.hasJournal ? 25 : 0) +
                (status.hasPivots ? 25 : 0) +
                (status.hasDocuments ? 25 : 0)
              : 0;
            return sum + overallProgress;
          }, 0) / projects.length;
        setProjectProgress(Math.round(avgProgress));
      }
    } catch (error) {
      logger.error("Error loading mentor data:", error);
    } finally {
      setLoading(false);
    }
  };

  const calculateUserPoints = (): number => {
    // Points come from community validation, not task completion
    const projects = ProjectService.getAllWorkspaces();
    let points = 0;

    projects.forEach((project) => {
      // Only public projects can earn points
      if (project.isPublic) {
        // Get upvotes/promotions for this project
        const projectStats = ProjectService.getProjectStats(project.code);

        // Points from upvotes (5 points per upvote)
        points += (projectStats.upvotes || 0) * 5;

        // Points from being promoted/featured (50 points)
        if (projectStats.promoted) {
          points += 50;
        }

        // Points from mentor endorsements (25 points each)
        points += (projectStats.endorsements || 0) * 25;

        // Points from project views (1 point per 10 views)
        points += Math.floor((projectStats.views || 0) / 10);
      }
    });

    return points;
  };

  const UNLOCK_THRESHOLD = 100; // Points needed to unlock mentor access

  const expertiseOptions = [
    "Business Strategy",
    "Product Development",
    "Marketing & Growth",
    "Technical/Engineering",
    "Design & UX",
    "Fundraising",
    "Sales",
    "Operations",
    "Legal & Compliance",
    "Finance & Accounting",
    "Social Impact",
    "Healthcare",
    "Education",
    "Sustainability",
  ];

  const handleRegisterMentor = async () => {
    if (!formData.name || !formData.email || formData.expertise.length === 0) {
      console.error("Please fill in all required fields");
      _setError("Please fill in all required fields");
      return;
    }

    const newMentor: MentorProfile = {
      id: `mentor-${Date.now()}`,
      ...formData,
      rating: 0,
      sessionsCompleted: 0,
      studentCount: 0,
      joinedDate: new Date().toISOString(),
      isActive: true,
      responseTime: "24 hours",
    };

    MentorService.registerMentor(newMentor);
    setMyProfile(newMentor);
    setActiveTab("dashboard");
  };

  const handleVisibilityChange = (
    visibility: "public" | "selective" | "private"
  ) => {
    if (!myProfile) {
      return;
    }

    const updated = { ...myProfile, visibility };
    MentorService.updateMentorProfile(updated);
    setMyProfile(updated);
  };

  const handleToggleActive = () => {
    if (!myProfile) {
      return;
    }

    const updated = { ...myProfile, isActive: !myProfile.isActive };
    MentorService.updateMentorProfile(updated);
    setMyProfile(updated);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#000000] flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-2 border-[#0070f3] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-[#737373]">Loading mentor hub...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#000000]">
      {/* Header */}
      <header className="border-b border-[#262626] bg-[#000000]/95 backdrop-blur-sm sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-4">
              <button
                onClick={() => navigate("/")}
                className="flex items-center space-x-2 text-[#737373] hover:text-white transition-colors"
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 19l-7-7 7-7"
                  />
                </svg>
                <span>Back</span>
              </button>
              <div className="w-px h-6 bg-[#262626]"></div>
              <h1 className="text-xl font-semibold text-white">Mentor Hub</h1>
            </div>

            {/* Progress Indicator */}
            <div className="flex items-center space-x-4">
              <div className="text-right">
                <div className="text-xs text-[#737373]">Your Points</div>
                <div className="text-lg font-semibold text-white">
                  {unlockPoints}
                </div>
              </div>
              {unlockPoints < UNLOCK_THRESHOLD && (
                <div className="text-xs text-[#f59e0b] bg-[#f59e0b]/10 px-3 py-1 rounded-full">
                  {UNLOCK_THRESHOLD - unlockPoints} points to unlock
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Unlock Progress Banner */}
        {unlockPoints < UNLOCK_THRESHOLD && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8"
          >
            <Card className="bg-gradient-to-r from-[#111111] to-[#1a1a1a] border-[#262626]">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-lg font-semibold text-white mb-1">
                      Unlock Mentor Access
                    </h3>
                    <p className="text-sm text-[#a3a3a3]">
                      Share your project publicly and earn community validation
                      to unlock mentor access
                    </p>
                  </div>
                  <div className="text-3xl">🔒</div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[#737373]">Progress to Unlock</span>
                    <span className="text-white">
                      {Math.round((unlockPoints / UNLOCK_THRESHOLD) * 100)}%
                    </span>
                  </div>
                  <div className="w-full bg-[#262626] rounded-full h-3">
                    <motion.div
                      className="bg-gradient-to-r from-[#f59e0b] to-[#ff6b35] h-3 rounded-full"
                      initial={{ width: 0 }}
                      animate={{
                        width: `${Math.min(
                          (unlockPoints / UNLOCK_THRESHOLD) * 100,
                          100
                        )}%`,
                      }}
                      transition={{ duration: 1, ease: "easeOut" }}
                    />
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                  <div className="bg-[#111111] rounded-lg p-2 text-center">
                    <div className="text-[#0070f3] font-semibold">+5 pts</div>
                    <div className="text-[#737373]">Per Upvote</div>
                  </div>
                  <div className="bg-[#111111] rounded-lg p-2 text-center">
                    <div className="text-[#00d924] font-semibold">+50 pts</div>
                    <div className="text-[#737373]">Featured</div>
                  </div>
                  <div className="bg-[#111111] rounded-lg p-2 text-center">
                    <div className="text-[#7c3aed] font-semibold">+25 pts</div>
                    <div className="text-[#737373]">Endorsement</div>
                  </div>
                  <div className="bg-[#111111] rounded-lg p-2 text-center">
                    <div className="text-[#06b6d4] font-semibold">+1 pt</div>
                    <div className="text-[#737373]">Per 10 Views</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Tabs */}
        <div className="flex space-x-1 mb-8 bg-[#111111] rounded-lg p-1 inline-flex">
          <button
            onClick={() => setActiveTab("browse")}
            className={`px-6 py-2 rounded-md text-sm font-medium transition-all ${
              activeTab === "browse"
                ? "bg-[#0070f3] text-white"
                : "text-[#737373] hover:text-white"
            }`}
          >
            Browse Mentors
          </button>
          <button
            onClick={() => setActiveTab("register")}
            className={`px-6 py-2 rounded-md text-sm font-medium transition-all ${
              activeTab === "register"
                ? "bg-[#0070f3] text-white"
                : "text-[#737373] hover:text-white"
            } ${myProfile ? "opacity-50 cursor-not-allowed" : ""}`}
            disabled={!!myProfile}
          >
            Become a Mentor
          </button>
          {myProfile && (
            <button
              onClick={() => setActiveTab("dashboard")}
              className={`px-6 py-2 rounded-md text-sm font-medium transition-all ${
                activeTab === "dashboard"
                  ? "bg-[#0070f3] text-white"
                  : "text-[#737373] hover:text-white"
              }`}
            >
              My Dashboard
            </button>
          )}
        </div>

        {/* Content */}
        <AnimatePresence mode="wait">
          {activeTab === "browse" && (
            <motion.div
              key="browse"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              {unlockPoints >= UNLOCK_THRESHOLD ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {mentors
                    .filter(
                      (m) =>
                        m.isActive &&
                        (m.visibility === "public" ||
                          m.visibility === "selective")
                    )
                    .map((mentor) => (
                      <Card
                        key={mentor.id}
                        variant="interactive"
                        className="hover:border-[#0070f3]/50"
                      >
                        <CardHeader>
                          <div className="flex items-start justify-between">
                            <div>
                              <CardTitle className="text-lg">
                                {mentor.name}
                              </CardTitle>
                              <CardDescription>
                                {mentor.experience}
                              </CardDescription>
                            </div>
                            {mentor.rating > 0 && (
                              <div className="flex items-center space-x-1">
                                <span className="text-[#f59e0b]">⭐</span>
                                <span className="text-sm text-white">
                                  {mentor.rating.toFixed(1)}
                                </span>
                              </div>
                            )}
                          </div>
                        </CardHeader>
                        <CardContent>
                          <div className="space-y-3">
                            <div className="flex flex-wrap gap-2">
                              {mentor.expertise.slice(0, 3).map((skill) => (
                                <span
                                  key={skill}
                                  className="text-xs px-2 py-1 bg-[#0070f3]/10 text-[#0070f3] rounded-full"
                                >
                                  {skill}
                                </span>
                              ))}
                              {mentor.expertise.length > 3 && (
                                <span className="text-xs px-2 py-1 text-[#737373]">
                                  +{mentor.expertise.length - 3} more
                                </span>
                              )}
                            </div>

                            <p className="text-sm text-[#a3a3a3] line-clamp-3">
                              {mentor.bio}
                            </p>

                            <div className="flex items-center justify-between text-xs text-[#737373]">
                              <span>{mentor.availability} availability</span>
                              <span>{mentor.sessionsCompleted} sessions</span>
                            </div>

                            <Button
                              variant="primary"
                              className="w-full"
                              onClick={() =>
                                window.open(
                                  mentor.calendlyLink || "#",
                                  "_blank"
                                )
                              }
                            >
                              Request Session
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                </div>
              ) : (
                <Card variant="default">
                  <CardContent className="text-center py-12">
                    <div className="text-6xl mb-4">🔒</div>
                    <h3 className="text-xl font-semibold text-white mb-2">
                      Earn Community Validation
                    </h3>
                    <p className="text-[#a3a3a3] mb-6 max-w-md mx-auto">
                      Share your project publicly and get upvotes from the
                      community to unlock mentor access
                    </p>
                    <div className="space-y-3">
                      <Button
                        variant="primary"
                        onClick={() => navigate("/projects")}
                        className="w-full max-w-xs"
                      >
                        Browse & Upvote Projects
                      </Button>
                      <p className="text-xs text-[#737373]">
                        Support others to build a stronger community
                      </p>
                    </div>
                  </CardContent>
                </Card>
              )}
            </motion.div>
          )}

          {activeTab === "register" && !myProfile && (
            <motion.div
              key="register"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <Card variant="default">
                <CardHeader>
                  <CardTitle>Become a Mentor</CardTitle>
                  <CardDescription>
                    Share your experience and help the next generation of
                    entrepreneurs
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-white mb-2">
                          Name *
                        </label>
                        <input
                          type="text"
                          value={formData.name}
                          onChange={(e) =>
                            setFormData({ ...formData, name: e.target.value })
                          }
                          className="w-full px-3 py-2 bg-[#111111] border border-[#262626] rounded-lg text-white focus:border-[#0070f3] focus:outline-none"
                          placeholder="Your full name"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-white mb-2">
                          Email *
                        </label>
                        <input
                          type="email"
                          value={formData.email}
                          onChange={(e) =>
                            setFormData({ ...formData, email: e.target.value })
                          }
                          className="w-full px-3 py-2 bg-[#111111] border border-[#262626] rounded-lg text-white focus:border-[#0070f3] focus:outline-none"
                          placeholder="your@email.com"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-white mb-2">
                        Experience Summary *
                      </label>
                      <input
                        type="text"
                        value={formData.experience}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            experience: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 bg-[#111111] border border-[#262626] rounded-lg text-white focus:border-[#0070f3] focus:outline-none"
                        placeholder="e.g., Serial Entrepreneur, 3x Founder, Product Manager at Google"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-white mb-2">
                        Areas of Expertise * (Select up to 5)
                      </label>
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                        {expertiseOptions.map((option) => (
                          <label
                            key={option}
                            className={`flex items-center space-x-2 p-2 rounded-lg border cursor-pointer transition-all ${
                              formData.expertise.includes(option)
                                ? "border-[#0070f3] bg-[#0070f3]/10"
                                : "border-[#262626] hover:border-[#404040]"
                            } ${
                              formData.expertise.length >= 5 &&
                              !formData.expertise.includes(option)
                                ? "opacity-50 cursor-not-allowed"
                                : ""
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={formData.expertise.includes(option)}
                              onChange={(e) => {
                                if (
                                  e.target.checked &&
                                  formData.expertise.length < 5
                                ) {
                                  setFormData({
                                    ...formData,
                                    expertise: [...formData.expertise, option],
                                  });
                                } else if (!e.target.checked) {
                                  setFormData({
                                    ...formData,
                                    expertise: formData.expertise.filter(
                                      (e) => e !== option
                                    ),
                                  });
                                }
                              }}
                              className="sr-only"
                            />
                            <span className="text-xs text-white">{option}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-white mb-2">
                        Bio
                      </label>
                      <textarea
                        value={formData.bio}
                        onChange={(e) =>
                          setFormData({ ...formData, bio: e.target.value })
                        }
                        className="w-full px-3 py-2 bg-[#111111] border border-[#262626] rounded-lg text-white focus:border-[#0070f3] focus:outline-none h-24 resize-none"
                        placeholder="Tell students about your journey and what you can help with..."
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-white mb-2">
                          Availability
                        </label>
                        <select
                          value={formData.availability}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              availability: e.target.value as any,
                            })
                          }
                          className="w-full px-3 py-2 bg-[#111111] border border-[#262626] rounded-lg text-white focus:border-[#0070f3] focus:outline-none"
                        >
                          <option value="daily">Daily</option>
                          <option value="weekly">Weekly</option>
                          <option value="monthly">Monthly</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-white mb-2">
                          Visibility
                        </label>
                        <select
                          value={formData.visibility}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              visibility: e.target.value as any,
                            })
                          }
                          className="w-full px-3 py-2 bg-[#111111] border border-[#262626] rounded-lg text-white focus:border-[#0070f3] focus:outline-none"
                        >
                          <option value="public">
                            Public (Anyone can request)
                          </option>
                          <option value="selective">
                            Selective (Review requests)
                          </option>
                          <option value="private">Private (Invite only)</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-white mb-2">
                          LinkedIn
                        </label>
                        <input
                          type="url"
                          value={formData.linkedin}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              linkedin: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 bg-[#111111] border border-[#262626] rounded-lg text-white focus:border-[#0070f3] focus:outline-none"
                          placeholder="linkedin.com/in/..."
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-white mb-2">
                        Calendly Link (Optional)
                      </label>
                      <input
                        type="url"
                        value={formData.calendlyLink}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            calendlyLink: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 bg-[#111111] border border-[#262626] rounded-lg text-white focus:border-[#0070f3] focus:outline-none"
                        placeholder="calendly.com/yourname"
                      />
                    </div>

                    <div className="flex justify-end space-x-4">
                      <Button
                        variant="outline"
                        onClick={() => setActiveTab("browse")}
                      >
                        Cancel
                      </Button>
                      <Button variant="primary" onClick={handleRegisterMentor}>
                        Register as Mentor
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {activeTab === "dashboard" && myProfile && (
            <motion.div
              key="dashboard"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
            >
              {/* Status Card */}
              <Card variant="default">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>Your Mentor Profile</CardTitle>
                    <div className="flex items-center space-x-2">
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-medium ${
                          myProfile.isActive
                            ? "bg-[#00d924]/10 text-[#00d924]"
                            : "bg-[#737373]/10 text-[#737373]"
                        }`}
                      >
                        {myProfile.isActive ? "Active" : "Inactive"}
                      </span>
                      <Button
                        variant={myProfile.isActive ? "outline" : "success"}
                        size="sm"
                        onClick={handleToggleActive}
                      >
                        {myProfile.isActive ? "Go Offline" : "Go Online"}
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="text-center p-4 bg-[#111111] rounded-lg">
                      <div className="text-2xl font-bold text-white">
                        {myProfile.sessionsCompleted}
                      </div>
                      <div className="text-sm text-[#737373]">
                        Sessions Completed
                      </div>
                    </div>
                    <div className="text-center p-4 bg-[#111111] rounded-lg">
                      <div className="text-2xl font-bold text-white">
                        {myProfile.studentCount}
                      </div>
                      <div className="text-sm text-[#737373]">
                        Students Helped
                      </div>
                    </div>
                    <div className="text-center p-4 bg-[#111111] rounded-lg">
                      <div className="text-2xl font-bold text-white">
                        {myProfile.rating > 0
                          ? myProfile.rating.toFixed(1)
                          : "N/A"}
                      </div>
                      <div className="text-sm text-[#737373]">
                        Average Rating
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Visibility Controls */}
              <Card variant="default">
                <CardHeader>
                  <CardTitle>Visibility Settings</CardTitle>
                  <CardDescription>
                    Control how students can find and contact you
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {(["public", "selective", "private"] as const).map(
                        (level) => (
                          <button
                            key={level}
                            onClick={() => handleVisibilityChange(level)}
                            className={`p-4 rounded-lg border transition-all ${
                              myProfile.visibility === level
                                ? "border-[#0070f3] bg-[#0070f3]/10"
                                : "border-[#262626] hover:border-[#404040]"
                            }`}
                          >
                            <div className="text-left">
                              <div className="font-medium text-white capitalize mb-1">
                                {level}
                              </div>
                              <div className="text-xs text-[#737373]">
                                {level === "public" &&
                                  "Anyone can request a session"}
                                {level === "selective" &&
                                  "You review each request"}
                                {level === "private" &&
                                  "Invite only, not listed"}
                              </div>
                            </div>
                          </button>
                        )
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Quick Actions */}
              <Card variant="default">
                <CardHeader>
                  <CardTitle>Quick Actions</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <Button variant="outline" className="w-full">
                      Edit Profile
                    </Button>
                    <Button variant="outline" className="w-full">
                      View Requests
                    </Button>
                    <Button variant="outline" className="w-full">
                      Schedule Settings
                    </Button>
                    <Button variant="outline" className="w-full">
                      Export Analytics
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default MentorHub;
