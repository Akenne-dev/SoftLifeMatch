import { describe, expect, it } from "vitest";
import { emailTemplates } from "@/server/services/email";
import { buttonLabel } from "@/server/services/notificationEmail";

describe("notification emails", () => {
  it("writes a friendly letter with one button and no raw markup", () => {
    const mail = emailTemplates.notification({
      name: "Kehinde",
      title: "Etana liked your profile <b>",
      body: "You're \"great\"",
      buttonLabel: "See who liked you",
      url: "https://softlifematch.onrender.com/app/matches?tab=likes",
      settingsUrl: "https://softlifematch.onrender.com/app/settings",
    });
    expect(mail.subject).toBe("Etana liked your profile <b>");
    expect(mail.html).toContain("Dear Kehinde,");
    expect(mail.html).toContain("Etana liked your profile &lt;b&gt;");
    expect(mail.html).toContain("See who liked you");
    expect(mail.html).toContain("The SoftLifeMatch Team");
    expect(mail.html).not.toContain("<b>");
    expect(mail.text).toContain("https://softlifematch.onrender.com/app/matches?tab=likes");
  });

  it("labels the button for the kinds with an obvious next step", () => {
    expect(buttonLabel("PROFILE_LIKE", "/app/matches?tab=likes")).toBe("See who liked you");
    expect(buttonLabel("SOFTCASH", "/app/softcash")).toBe("See your wallet");
    expect(buttonLabel("ANNOUNCEMENT", null)).toBe("Open SoftLifeMatch");
  });
});
