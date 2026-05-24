/** User-facing message for /api/generate-exercise error payloads. */
export function messageForGenerateExerciseError(data: {
  error?: string;
  detail?: string;
  code?: string;
}): string {
  if (data.code === "email_not_verified") {
    return data.error ?? "Verify your email before generating exercises.";
  }
  if (data.code === "app_check_required") {
    return (
      data.error ??
      "This app could not verify its identity. Refresh the page or update to the latest app version, then try again."
    );
  }
  if (data.code === "app_check_invalid") {
    return (
      data.error ??
      "App verification failed. Refresh the page or update the app, then try again."
    );
  }
  if (data.code === "ip_rate_limit_exceeded") {
    return data.error ?? "Too many generation requests from this network. Try again later.";
  }
  if (data.code === "rate_limit_exceeded") {
    return data.error ?? "Monthly generation limit reached for your plan.";
  }
  if (data.detail) {
    return `${data.error ?? "Generation failed"}: ${data.detail}`;
  }
  return data.error ?? "Image generation failed.";
}
