import { allowAllRobots, setDefaultRobotsGuard } from "@/lib/http/robots";

// Fixture fetchers serve postings, while robots policy tests inject their own guard.
setDefaultRobotsGuard(allowAllRobots);
