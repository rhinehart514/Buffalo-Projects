import { allowAllRobots, setDefaultRobotsGuard } from "./robots";

// Fixture fetchers serve postings, while robots policy tests inject their own guard.
setDefaultRobotsGuard(allowAllRobots);
