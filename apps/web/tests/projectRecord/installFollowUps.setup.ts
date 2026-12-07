import { installLoopFollowUps } from "@/projectRecord/afterClose";

// The routes and the cron install what follows a close; these suites call the
// stores directly, so they install it the same way.
installLoopFollowUps();
