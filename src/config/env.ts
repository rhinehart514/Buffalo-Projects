/**
 * Environment configuration with validation
 * Ensures required environment variables are present
 */

interface EnvConfig {
  GEMINI_API_KEY: string;
  IS_DEVELOPMENT: boolean;
  IS_PRODUCTION: boolean;
}

class EnvironmentValidator {
  private config: EnvConfig;

  constructor() {
    this.config = this.validateAndLoad();
  }

  private validateAndLoad(): EnvConfig {
    // Get environment variables
    const geminiKey = import.meta.env.VITE_GEMINI_API_KEY || '';
    const isDev = import.meta.env.DEV;
    const isProd = import.meta.env.PROD;

    // Validation rules
    const errors: string[] = [];

    // Check for required API key in production
    if (isProd && (!geminiKey || geminiKey === 'your_api_key_here')) {
      errors.push('VITE_GEMINI_API_KEY is required for production');
    }

    // In development, warn but don't fail
    if (isDev && (!geminiKey || geminiKey === 'your_api_key_here')) {
      console.warn('[Config] Warning: VITE_GEMINI_API_KEY is not configured. AI features will be disabled.');
    }

    // Throw if critical errors in production
    if (errors.length > 0 && isProd) {
      const errorMessage = `Environment configuration errors:\n${errors.join('\n')}`;
      throw new Error(errorMessage);
    }

    return {
      GEMINI_API_KEY: geminiKey,
      IS_DEVELOPMENT: isDev,
      IS_PRODUCTION: isProd
    };
  }

  get geminiApiKey(): string {
    return this.config.GEMINI_API_KEY;
  }

  get isDevelopment(): boolean {
    return this.config.IS_DEVELOPMENT;
  }

  get isProduction(): boolean {
    return this.config.IS_PRODUCTION;
  }

  get hasValidApiKey(): boolean {
    return this.config.GEMINI_API_KEY !== '' &&
           this.config.GEMINI_API_KEY !== 'your_api_key_here';
  }
}

// Export singleton instance
export const env = new EnvironmentValidator();

// Export for type checking
export type { EnvConfig };