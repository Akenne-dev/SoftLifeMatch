/** Runs once when the server starts. */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startReminderTimer } = await import("@/server/services/reminders");
    startReminderTimer();
  }
}
