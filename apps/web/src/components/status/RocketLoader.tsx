import styles from "./RocketLoader.module.css";

import { cn } from "@/lib/utils";

/** Delayed, indeterminate loading mark. Content never waits for the animation. */
export function RocketLoader({
  message = "Loading Buffalo Projects",
  compact = false,
}: {
  message?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(styles["loader"], compact ? styles["compact"] : "")}
      role="status"
      aria-label={message}
    >
      <svg
        viewBox="320 230 420 450"
        aria-hidden="true"
        className={styles["rocket"]}
      >
        <path
          pathLength="1"
          className={styles["part0"]}
          fillRule="evenodd"
          d="M398 276 C377 296 358 320 359 340 C360 369 394 389 442 401 L425 439 C392 447 370 464 355 489 L331 538 L411 517 L408 536 L488 583 L507 569 L535 646 L569 516 L589 483 C620 501 650 518 679 514 C704 510 714 485 710 446 C697 468 687 479 672 477 C654 474 635 452 616 430 C626 391 635 350 636 309 C638 275 632 251 616 251 C580 252 526 282 472 351 L420 339 C384 331 383 305 398 276 Z M555 334 A38 38 0 1 0 555 410 A38 38 0 1 0 555 334 Z"
        />
        <path
          pathLength="1"
          className={styles["part1"]}
          d="M400 566 C382 586 372 615 367 651 C386 638 401 615 414 581 C410 576 405 571 400 566 Z"
        />
        <path
          pathLength="1"
          className={styles["part2"]}
          d="M428 582 C411 603 402 631 398 664 C417 648 431 622 441 588 C437 586 433 584 428 582 Z"
        />
        <path
          pathLength="1"
          className={styles["part3"]}
          d="M458 586 C446 608 440 637 442 668 C459 650 470 620 473 591 C468 590 463 588 458 586 Z"
        />
      </svg>
      <span className={styles["message"]}>{message}</span>
    </div>
  );
}
