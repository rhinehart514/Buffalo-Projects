/**
 * Shared validation utilities for API routes
 *
 * This module provides common Zod schemas and helpers for validating
 * API requests with consistent error handling.
 */

import { NextResponse } from "next/server";
import { z } from "zod";

/**
 * Validation error response type
 */
interface ValidationError {
  error: string;
  details?: z.ZodIssue[];
}

/**
 * Validate request body against a Zod schema
 *
 * @param request - The Next.js request object
 * @param schema - Zod schema to validate against
 * @returns Validated data or null if validation fails
 */
export async function validateRequest<T extends z.ZodType>(
  request: Request,
  schema: T,
): Promise<
  { success: true; data: z.infer<T> } | { success: false; error: NextResponse }
> {
  try {
    const body: unknown = await request.json();
    const validated = schema.parse(body);

    return { success: true, data: validated };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        success: false,
        error: NextResponse.json<ValidationError>(
          {
            error: "Validation failed",
            details: error.issues,
          },
          { status: 400 },
        ),
      };
    }

    if (error instanceof SyntaxError) {
      return {
        success: false,
        error: NextResponse.json<ValidationError>(
          {
            error: "Invalid JSON in request body",
          },
          { status: 400 },
        ),
      };
    }

    return {
      success: false,
      error: NextResponse.json<ValidationError>(
        {
          error: "Request validation failed",
        },
        { status: 400 },
      ),
    };
  }
}

/**
 * Create a standardized error response
 *
 * @param message - Error message
 * @param status - HTTP status code
 * @param details - Optional error details
 */
export function errorResponse(
  message: string,
  status: number = 400,
  details?: unknown,
): NextResponse<ValidationError> {
  const response: ValidationError = { error: message };
  if (details) {
    response.details = details as z.ZodIssue[];
  }
  return NextResponse.json<ValidationError>(response, { status });
}

/**
 * Create a standardized success response
 *
 * @param data - Response data
 * @param status - HTTP status code
 */
export function successResponse<T>(
  data: T,
  status: number = 200,
): NextResponse<T> {
  return NextResponse.json(data, { status });
}
