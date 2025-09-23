import { IframeEmbed } from "../types";

// Allowed domains for iframe embeds (security whitelist)
const ALLOWED_DOMAINS = [
  // Design & Prototyping
  "framer.com",
  "figma.com",
  "invisionapp.com",
  "marvel-app.com",

  // Code Sharing & Demos
  "codepen.io",
  "codesandbox.io",
  "jsfiddle.net",
  "replit.com",

  // Video
  "youtube.com",
  "vimeo.com",
  "loom.com",

  // Hosting Platforms
  "github.io",
  "vercel.app",
  "netlify.app",
  "surge.sh",
  "firebase.app",
  "herokuapp.com",

  // Educational
  "observablehq.com",
  "glitch.com",

  // Business Tools
  "typeform.com",
  "airtable.com",
  "notion.so",
];

export class IframeService {
  /**
   * Validates if a URL is safe for iframe embedding
   */
  static validateEmbedUrl(url: string): {
    isValid: boolean;
    reason?: string;
    embedType?: IframeEmbed["embedType"];
  } {
    try {
      const urlObj = new URL(url);
      const hostname = urlObj.hostname.toLowerCase();

      // Check against whitelist
      const isAllowed = ALLOWED_DOMAINS.some(
        (domain) => hostname === domain || hostname.endsWith(`.${domain}`)
      );

      if (!isAllowed) {
        return {
          isValid: false,
          reason: `Domain "${hostname}" is not in the approved list for security reasons`,
        };
      }

      // Determine embed type based on domain
      const embedType = this.detectEmbedType(hostname);

      // Protocol validation
      if (!["https:", "http:"].includes(urlObj.protocol)) {
        return {
          isValid: false,
          reason: "Only HTTP and HTTPS URLs are allowed",
        };
      }

      // Additional validation for specific platforms
      const platformValidation = this.validatePlatformSpecific(
        urlObj,
        embedType
      );
      if (!platformValidation.isValid) {
        return platformValidation;
      }

      return {
        isValid: true,
        embedType,
      };
    } catch {
      return {
        isValid: false,
        reason: "Invalid URL format",
      };
    }
  }

  /**
   * Detects the platform type based on hostname
   */
  private static detectEmbedType(hostname: string): IframeEmbed["embedType"] {
    if (hostname.includes("framer.com")) {
      return "framer";
    }
    if (hostname.includes("figma.com")) {
      return "figma";
    }
    if (hostname.includes("codepen.io")) {
      return "codepen";
    }
    if (hostname.includes("youtube.com")) {
      return "youtube";
    }
    if (hostname.includes("vimeo.com")) {
      return "vimeo";
    }
    if (hostname.includes("github.io")) {
      return "github_pages";
    }
    if (hostname.includes("vercel.app")) {
      return "vercel";
    }
    if (hostname.includes("netlify.app")) {
      return "netlify";
    }

    return "custom";
  }

  /**
   * Platform-specific URL validation
   */
  private static validatePlatformSpecific(
    url: URL,
    embedType: IframeEmbed["embedType"]
  ): { isValid: boolean; reason?: string } {
    switch (embedType) {
      case "framer":
        // Framer embeds should use /embed/ or /share/ paths
        if (
          !url.pathname.includes("/embed/") &&
          !url.pathname.includes("/share/")
        ) {
          return {
            isValid: false,
            reason:
              "Framer URLs must be shareable links (contain /embed/ or /share/)",
          };
        }
        break;

      case "figma":
        // Figma embeds should be prototype or file links
        if (
          !url.pathname.includes("/proto/") &&
          !url.pathname.includes("/file/")
        ) {
          return {
            isValid: false,
            reason: "Figma URLs must be prototype or file links",
          };
        }
        break;

      case "youtube":
        // YouTube embeds should use /embed/ format
        if (!url.pathname.includes("/embed/")) {
          return {
            isValid: false,
            reason:
              "YouTube URLs must use the embed format (youtube.com/embed/VIDEO_ID)",
          };
        }
        break;
    }

    return { isValid: true };
  }

  /**
   * Converts shareable URLs to embeddable URLs when possible
   */
  static convertToEmbedUrl(url: string): string {
    try {
      const urlObj = new URL(url);
      const hostname = urlObj.hostname.toLowerCase();

      // YouTube: Convert watch URLs to embed URLs
      if (hostname.includes("youtube.com") && urlObj.pathname === "/watch") {
        const videoId = urlObj.searchParams.get("v");
        if (videoId) {
          return `https://www.youtube.com/embed/${videoId}`;
        }
      }

      // YouTube short URLs
      if (hostname.includes("youtu.be")) {
        const videoId = urlObj.pathname.slice(1);
        return `https://www.youtube.com/embed/${videoId}`;
      }

      // Vimeo: Convert vimeo.com/ID to player.vimeo.com/video/ID
      if (hostname.includes("vimeo.com") && !hostname.includes("player.")) {
        const videoId = urlObj.pathname.slice(1);
        return `https://player.vimeo.com/video/${videoId}`;
      }

      // Return original URL if no conversion needed
      return url;
    } catch {
      return url;
    }
  }

  /**
   * Gets recommended dimensions for different embed types
   */
  static getRecommendedDimensions(
    embedType: IframeEmbed["type"] | IframeEmbed["embedType"] | undefined
  ): IframeEmbed["dimensions"] {
    const dimensionMap: Record<string, IframeEmbed["dimensions"]> = {
      framer: { height: 600, aspectRatio: "auto" },
      figma: { height: 450, aspectRatio: "16:9" },
      codepen: { height: 400, aspectRatio: "auto" },
      youtube: { height: 315, aspectRatio: "16:9" },
      vimeo: { height: 315, aspectRatio: "16:9" },
      github_pages: { height: 600, aspectRatio: "auto" },
      vercel: { height: 600, aspectRatio: "auto" },
      netlify: { height: 600, aspectRatio: "auto" },
      custom: { height: 400, aspectRatio: "auto" },
    };

    return dimensionMap[embedType || "custom"] || dimensionMap.custom;
  }

  /**
   * Gets security sandbox attributes for iframe
   */
  static getSandboxAttributes(
    embedType: IframeEmbed["type"] | IframeEmbed["embedType"] | string
  ): string {
    const baseSandbox =
      "allow-scripts allow-same-origin allow-popups allow-forms";

    // Additional permissions for specific platforms
    const typeSpecific: Record<string, string> = {
      youtube: " allow-encrypted-media",
      vimeo: " allow-encrypted-media",
      framer: " allow-downloads",
      codepen: " allow-modals",
    };

    return baseSandbox + ((embedType && typeSpecific[embedType]) || "");
  }

  /**
   * Creates a complete iframe embed configuration
   */
  static createEmbedConfig(
    url: string,
    title: string,
    description?: string,
    customDimensions?: IframeEmbed["dimensions"]
  ): IframeEmbed | null {
    const validation = this.validateEmbedUrl(url);

    if (!validation.isValid) {
      throw new Error(validation.reason || "Invalid embed URL");
    }

    const embedUrl = this.convertToEmbedUrl(url);
    const embedType = validation.embedType!;
    const recommendedDimensions = this.getRecommendedDimensions(embedType);

    return {
      id: Date.now().toString(),
      url: embedUrl,
      title,
      description,
      type: embedType,
      embedType,
      addedAt: new Date().toISOString(),
      dimensions: customDimensions || recommendedDimensions,
      allowFeatures:
        embedType === "youtube" || embedType === "vimeo"
          ? ["encrypted-media"]
          : [],
      isVerified: true,
    };
  }

  /**
   * Parses an embed URL and returns embed configuration
   */
  static parseEmbedUrl(url: string): IframeEmbed | null {
    try {
      const validation = this.validateEmbedUrl(url);
      if (!validation.isValid) {
        return null;
      }

      const embedUrl = this.convertToEmbedUrl(url);
      const embedType = validation.embedType || "custom";

      return {
        id: Date.now().toString(),
        url: embedUrl,
        title: new URL(url).hostname,
        type: embedType,
        embedType,
        addedAt: new Date().toISOString(),
        dimensions: this.getRecommendedDimensions(embedType),
        allowFeatures: [],
        isVerified: true,
      };
    } catch {
      return null;
    }
  }
}

export default IframeService;
