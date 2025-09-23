import { logger } from "../utils/logger";

export interface MentorProfile {
  id: string;
  name: string;
  email: string;
  expertise: string[];
  experience: string;
  bio: string;
  availability: "daily" | "weekly" | "monthly";
  visibility: "public" | "selective" | "private";
  linkedin?: string;
  calendlyLink?: string;
  isActive: boolean;
  rating: number;
  sessionsCompleted: number;
  studentCount: number;
  joinedDate: string;
  responseTime: string;
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface Mentor extends MentorProfile {
  // Additional fields for display
}

export interface MentorRequest {
  id: string;
  studentId: string;
  mentorId: string;
  projectCode: string;
  message: string;
  status: "pending" | "accepted" | "declined";
  requestDate: string;
  responseDate?: string;
}

const MENTORS_STORAGE_KEY = "buffalo-mentors";
const MENTOR_REQUESTS_KEY = "buffalo-mentor-requests";
const CURRENT_MENTOR_KEY = "buffalo-current-mentor";

export class MentorService {
  // Register a new mentor
  static registerMentor(profile: MentorProfile): void {
    const mentors = this.getAllMentors();
    mentors.push(profile);
    localStorage.setItem(MENTORS_STORAGE_KEY, JSON.stringify(mentors));
    localStorage.setItem(CURRENT_MENTOR_KEY, profile.id);
  }

  // Get all mentors
  static getAllMentors(): MentorProfile[] {
    try {
      const stored = localStorage.getItem(MENTORS_STORAGE_KEY);
      if (!stored) {
        // Initialize with sample mentors
        return this.initializeSampleMentors();
      }
      return JSON.parse(stored);
    } catch (error) {
      logger.error("Error loading mentors:", error);
      return [];
    }
  }

  // Get available mentors (active and visible)
  static getAvailableMentors(): Mentor[] {
    return this.getAllMentors().filter(
      (m) =>
        m.isActive &&
        (m.visibility === "public" || m.visibility === "selective")
    );
  }

  // Get current user's mentor profile
  static getCurrentMentorProfile(): MentorProfile | null {
    try {
      const currentId = localStorage.getItem(CURRENT_MENTOR_KEY);
      if (!currentId) {
        return null;
      }

      const mentors = this.getAllMentors();
      return mentors.find((m) => m.id === currentId) || null;
    } catch {
      return null;
    }
  }

  // Update mentor profile
  static updateMentorProfile(profile: MentorProfile): void {
    const mentors = this.getAllMentors();
    const index = mentors.findIndex((m) => m.id === profile.id);
    if (index >= 0) {
      mentors[index] = profile;
      localStorage.setItem(MENTORS_STORAGE_KEY, JSON.stringify(mentors));
    }
  }

  // Create mentor request
  static createMentorRequest(
    mentorId: string,
    projectCode: string,
    message: string
  ): MentorRequest {
    const request: MentorRequest = {
      id: `req-${Date.now()}`,
      studentId: "current-user", // Would be actual user ID in production
      mentorId,
      projectCode,
      message,
      status: "pending",
      requestDate: new Date().toISOString(),
    };

    const requests = this.getAllRequests();
    requests.push(request);
    localStorage.setItem(MENTOR_REQUESTS_KEY, JSON.stringify(requests));

    return request;
  }

  // Get all mentor requests
  static getAllRequests(): MentorRequest[] {
    try {
      const stored = localStorage.getItem(MENTOR_REQUESTS_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  }

  // Get requests for a specific mentor
  static getMentorRequests(mentorId: string): MentorRequest[] {
    return this.getAllRequests().filter((r) => r.mentorId === mentorId);
  }

  // Initialize sample mentors for demo
  private static initializeSampleMentors(): MentorProfile[] {
    const sampleMentors: MentorProfile[] = [
      {
        id: "mentor-1",
        name: "Sarah Chen",
        email: "sarah.chen@example.com",
        expertise: [
          "Product Development",
          "Technical/Engineering",
          "Fundraising",
        ],
        experience: "3x Founder, Former Google PM",
        bio: "Serial entrepreneur with 15 years in tech. Built and sold two SaaS companies. Passionate about helping students navigate the startup journey.",
        availability: "weekly",
        visibility: "public",
        linkedin: "https://linkedin.com/in/sarahchen",
        calendlyLink: "https://calendly.com/sarahchen",
        isActive: true,
        rating: 4.8,
        sessionsCompleted: 47,
        studentCount: 23,
        joinedDate: "2024-01-15T00:00:00Z",
        responseTime: "24 hours",
      },
      {
        id: "mentor-2",
        name: "Michael Rodriguez",
        email: "michael.r@example.com",
        expertise: ["Marketing & Growth", "Sales", "Business Strategy"],
        experience: "CMO at TechCorp, Growth Advisor",
        bio: "Helped 50+ startups achieve product-market fit and scale to $1M+ ARR. Specializing in B2B SaaS and marketplace growth strategies.",
        availability: "monthly",
        visibility: "selective",
        linkedin: "https://linkedin.com/in/mrodriguez",
        isActive: true,
        rating: 4.9,
        sessionsCompleted: 89,
        studentCount: 41,
        joinedDate: "2023-11-20T00:00:00Z",
        responseTime: "48 hours",
      },
      {
        id: "mentor-3",
        name: "Dr. Emily Watson",
        email: "emily.watson@example.com",
        expertise: ["Healthcare", "Social Impact", "Operations"],
        experience: "Healthcare Innovation Director, MD/MBA",
        bio: "Physician-entrepreneur bridging healthcare and technology. Founded two healthtech companies and advise Buffalo medical startups.",
        availability: "weekly",
        visibility: "public",
        linkedin: "https://linkedin.com/in/emilywatson",
        calendlyLink: "https://calendly.com/drwatson",
        isActive: true,
        rating: 4.7,
        sessionsCompleted: 31,
        studentCount: 18,
        joinedDate: "2024-02-01T00:00:00Z",
        responseTime: "36 hours",
      },
      {
        id: "mentor-4",
        name: "James Park",
        email: "james.park@example.com",
        expertise: ["Finance & Accounting", "Fundraising", "Business Strategy"],
        experience: "Former VC Partner, CFO at Unicorn Startup",
        bio: "Raised $500M+ across multiple rounds. Now helping students understand venture capital, financial modeling, and fundraising strategies.",
        availability: "monthly",
        visibility: "selective",
        linkedin: "https://linkedin.com/in/jamespark",
        isActive: true,
        rating: 4.6,
        sessionsCompleted: 62,
        studentCount: 35,
        joinedDate: "2023-09-10T00:00:00Z",
        responseTime: "72 hours",
      },
      {
        id: "mentor-5",
        name: "Alexandra Green",
        email: "alex.green@example.com",
        expertise: ["Sustainability", "Social Impact", "Operations"],
        experience: "Founder of GreenTech Solutions, B Corp Advisor",
        bio: "Building sustainable businesses that make a difference. Expert in circular economy, ESG metrics, and impact measurement.",
        availability: "weekly",
        visibility: "public",
        linkedin: "https://linkedin.com/in/alexgreen",
        calendlyLink: "https://calendly.com/alexgreen",
        isActive: true,
        rating: 4.9,
        sessionsCompleted: 28,
        studentCount: 15,
        joinedDate: "2024-03-01T00:00:00Z",
        responseTime: "24 hours",
      },
    ];

    localStorage.setItem(MENTORS_STORAGE_KEY, JSON.stringify(sampleMentors));
    return sampleMentors;
  }

  // Calculate mentor match score based on project needs
  static calculateMatchScore(
    mentor: MentorProfile,
    projectTags: string[]
  ): number {
    let score = 0;

    // Check expertise overlap
    projectTags.forEach((tag) => {
      mentor.expertise.forEach((expertise) => {
        if (
          expertise.toLowerCase().includes(tag.toLowerCase()) ||
          tag.toLowerCase().includes(expertise.toLowerCase())
        ) {
          score += 20;
        }
      });
    });

    // Availability bonus
    if (mentor.availability === "daily") {
      score += 10;
    }
    if (mentor.availability === "weekly") {
      score += 5;
    }

    // Rating bonus
    score += mentor.rating * 5;

    // Activity bonus
    if (mentor.isActive) {
      score += 10;
    }
    if (mentor.visibility === "public") {
      score += 5;
    }

    return Math.min(score, 100);
  }

  // Get recommended mentors for a project
  static getRecommendedMentors(
    projectTags: string[],
    limit: number = 3
  ): MentorProfile[] {
    const mentors = this.getAvailableMentors();

    return mentors
      .map((mentor) => ({
        mentor,
        score: this.calculateMatchScore(mentor, projectTags),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((item) => item.mentor);
  }
}
