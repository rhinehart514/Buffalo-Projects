import { describe, expect, it, vi } from "vitest";

import {
  RateLimiter,
  sanitizeClassCode,
  sanitizeFileName,
  sanitizeProjectCode,
  validateClassCode,
  validateEmail,
  validateFileSize,
  validateFileType,
  validatePassword,
  validateProjectCode,
  validateProjectName,
  validateURL,
} from "@/utils/validation";

describe("validateProjectCode", () => {
  it("accepts valid BUF-XXXX format", () => {
    expect(validateProjectCode("BUF-A1B2")).toBe(true);
  });

  it("is case insensitive", () => {
    expect(validateProjectCode("buf-a1b2")).toBe(true);
  });

  it("rejects codes without BUF- prefix", () => {
    expect(validateProjectCode("ABC-1234")).toBe(false);
  });

  it("rejects codes with wrong length suffix", () => {
    expect(validateProjectCode("BUF-AB")).toBe(false);
    expect(validateProjectCode("BUF-ABCDE")).toBe(false);
  });

  it("strips non-alphanumeric characters before validation", () => {
    expect(validateProjectCode("BUF-A!B@2")).toBe(false);
  });
});

describe("sanitizeProjectCode", () => {
  it("uppercases the code", () => {
    expect(sanitizeProjectCode("buf-a1b2")).toBe("BUF-A1B2");
  });

  it("removes invalid characters", () => {
    expect(sanitizeProjectCode("BUF-A!B@2#")).toBe("BUF-AB2");
  });

  it("truncates to 8 characters", () => {
    expect(sanitizeProjectCode("BUF-ABCDEFGH")).toHaveLength(8);
  });
});

describe("validateEmail", () => {
  it("accepts valid email", () => {
    expect(validateEmail("test@example.com")).toBe(true);
  });

  it("accepts email with subdomain", () => {
    expect(validateEmail("test@sub.example.com")).toBe(true);
  });

  it("rejects email without @", () => {
    expect(validateEmail("testexample.com")).toBe(false);
  });

  it("rejects email without domain", () => {
    expect(validateEmail("test@")).toBe(false);
  });

  it("rejects email with spaces", () => {
    expect(validateEmail("test @example.com")).toBe(false);
  });

  it("rejects empty string", () => {
    expect(validateEmail("")).toBe(false);
  });
});

describe("validateURL", () => {
  it("accepts valid https URL", () => {
    expect(validateURL("https://example.com")).toBe(true);
  });

  it("rejects empty string", () => {
    expect(validateURL("")).toBe(false);
  });

  it("rejects invalid URL", () => {
    expect(validateURL("not-a-url")).toBe(false);
  });

  it("rejects javascript protocol", () => {
    expect(validateURL("javascript:alert(1)")).toBe(false);
  });
});

describe("validateClassCode", () => {
  it("accepts valid DEPT-### format (3-letter dept)", () => {
    expect(validateClassCode("CSE-101")).toBe(true);
  });

  it("accepts valid DEPT-### format (4-letter dept)", () => {
    expect(validateClassCode("MATH-201")).toBe(true);
  });

  it("is case insensitive", () => {
    expect(validateClassCode("cse-101")).toBe(true);
  });

  it("rejects codes with wrong number format", () => {
    expect(validateClassCode("CSE-10")).toBe(false);
    expect(validateClassCode("CSE-1001")).toBe(false);
  });

  it("rejects codes with 2-letter department", () => {
    expect(validateClassCode("CS-101")).toBe(false);
  });

  it("rejects codes with 5-letter department", () => {
    expect(validateClassCode("ABCDE-101")).toBe(false);
  });
});

describe("sanitizeClassCode", () => {
  it("uppercases the code", () => {
    expect(sanitizeClassCode("cse-101")).toBe("CSE-101");
  });

  it("removes invalid characters", () => {
    expect(sanitizeClassCode("CSE!-101")).toBe("CSE-101");
  });

  it("truncates to 8 characters", () => {
    expect(sanitizeClassCode("MATHEMATICS-101")).toHaveLength(8);
  });
});

describe("validateProjectName", () => {
  it("accepts valid name", () => {
    const result = validateProjectName("My Project");
    expect(result.isValid).toBe(true);
    expect(result.error).toBeUndefined();
  });

  it("rejects empty name", () => {
    const result = validateProjectName("");
    expect(result.isValid).toBe(false);
    expect(result.error).toBe("Project name is required");
  });

  it("rejects whitespace-only name", () => {
    const result = validateProjectName("   ");
    expect(result.isValid).toBe(false);
    expect(result.error).toBe("Project name is required");
  });

  it("rejects name shorter than 3 chars", () => {
    const result = validateProjectName("AB");
    expect(result.isValid).toBe(false);
    expect(result.error).toContain("at least 3 characters");
  });

  it("rejects name longer than 100 chars", () => {
    const result = validateProjectName("A".repeat(101));
    expect(result.isValid).toBe(false);
    expect(result.error).toContain("less than 100");
  });

  it("rejects name with HTML tags (sanitization length mismatch)", () => {
    const result = validateProjectName("<script>alert</script>");
    expect(result.isValid).toBe(false);
    expect(result.error).toContain("invalid characters");
  });

  it("accepts name at exactly 3 chars", () => {
    const result = validateProjectName("Foo");
    expect(result.isValid).toBe(true);
  });

  it("accepts name at exactly 100 chars", () => {
    const result = validateProjectName("A".repeat(100));
    expect(result.isValid).toBe(true);
  });
});

describe("sanitizeFileName", () => {
  it("preserves valid file names", () => {
    expect(sanitizeFileName("file.txt")).toBe("file.txt");
  });

  it("replaces invalid characters with underscore", () => {
    expect(sanitizeFileName("my file (1).txt")).toBe("my_file__1_.txt");
  });

  it("collapses multiple dots", () => {
    expect(sanitizeFileName("file...txt")).toBe("file.txt");
  });

  it("preserves hyphens and underscores", () => {
    expect(sanitizeFileName("my-file_v2.txt")).toBe("my-file_v2.txt");
  });

  it("truncates to 255 characters", () => {
    const longName = "a".repeat(300) + ".txt";
    expect(sanitizeFileName(longName).length).toBeLessThanOrEqual(255);
  });
});

describe("validateFileType", () => {
  it("accepts file with allowed extension", () => {
    expect(validateFileType("photo.jpg", ["jpg", "png", "gif"])).toBe(true);
  });

  it("rejects file with disallowed extension", () => {
    expect(validateFileType("script.exe", ["jpg", "png"])).toBe(false);
  });

  it("is case insensitive on extension check", () => {
    expect(validateFileType("photo.JPG", ["jpg"])).toBe(true);
  });

  it("rejects file with no extension", () => {
    expect(validateFileType("noextension", ["jpg"])).toBe(false);
  });
});

describe("validateFileSize", () => {
  it("accepts file within default 10MB limit", () => {
    expect(validateFileSize(5 * 1024 * 1024)).toBe(true);
  });

  it("rejects file exceeding default 10MB limit", () => {
    expect(validateFileSize(11 * 1024 * 1024)).toBe(false);
  });

  it("accepts file at exactly the limit", () => {
    expect(validateFileSize(10 * 1024 * 1024)).toBe(true);
  });

  it("uses custom max size", () => {
    expect(validateFileSize(3 * 1024 * 1024, 2)).toBe(false);
    expect(validateFileSize(1 * 1024 * 1024, 2)).toBe(true);
  });

  it("accepts 0 size", () => {
    expect(validateFileSize(0)).toBe(true);
  });
});

describe("RateLimiter", () => {
  it("allows requests within limit", () => {
    const limiter = new RateLimiter(3, 60000);
    expect(limiter.isAllowed("user1")).toBe(true);
    expect(limiter.isAllowed("user1")).toBe(true);
    expect(limiter.isAllowed("user1")).toBe(true);
  });

  it("blocks requests exceeding limit", () => {
    const limiter = new RateLimiter(2, 60000);
    limiter.isAllowed("user1");
    limiter.isAllowed("user1");
    expect(limiter.isAllowed("user1")).toBe(false);
  });

  it("tracks keys independently", () => {
    const limiter = new RateLimiter(1, 60000);
    expect(limiter.isAllowed("user1")).toBe(true);
    expect(limiter.isAllowed("user2")).toBe(true);
    expect(limiter.isAllowed("user1")).toBe(false);
  });

  it("allows requests after window expires", () => {
    const limiter = new RateLimiter(1, 100);
    limiter.isAllowed("user1");
    expect(limiter.isAllowed("user1")).toBe(false);

    // Advance time past window
    vi.useFakeTimers();
    vi.advanceTimersByTime(150);
    expect(limiter.isAllowed("user1")).toBe(true);
    vi.useRealTimers();
  });

  it("reset clears attempts for a key", () => {
    const limiter = new RateLimiter(1, 60000);
    limiter.isAllowed("user1");
    expect(limiter.isAllowed("user1")).toBe(false);
    limiter.reset("user1");
    expect(limiter.isAllowed("user1")).toBe(true);
  });
});

describe("validatePassword", () => {
  it("accepts strong password", () => {
    const result = validatePassword("Str0ng!Pass");
    expect(result.isValid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it("rejects short password", () => {
    const result = validatePassword("Sh0!t");
    expect(result.isValid).toBe(false);
    expect(result.errors).toContain("Password must be at least 8 characters");
  });

  it("requires uppercase letter", () => {
    const result = validatePassword("lowercase1!");
    expect(result.errors).toContain(
      "Password must contain at least one uppercase letter",
    );
  });

  it("requires lowercase letter", () => {
    const result = validatePassword("UPPERCASE1!");
    expect(result.errors).toContain(
      "Password must contain at least one lowercase letter",
    );
  });

  it("requires a number", () => {
    const result = validatePassword("NoNumber!");
    expect(result.errors).toContain(
      "Password must contain at least one number",
    );
  });

  it("requires a special character", () => {
    const result = validatePassword("NoSpecial1");
    expect(result.errors).toContain(
      "Password must contain at least one special character",
    );
  });

  it("returns multiple errors for very weak password", () => {
    const result = validatePassword("abc");
    expect(result.isValid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(1);
  });
});
