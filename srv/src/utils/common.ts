// Standardized API success response
export function successResponse<T>(data: T, message?: string) {
  return {
    success: true,
    data,
    message,
  };
}

// Standardized API error response
export function errorResponse(error: string, statusCode = 400) {
  return {
    success: false,
    error,
    statusCode,
  };
}
