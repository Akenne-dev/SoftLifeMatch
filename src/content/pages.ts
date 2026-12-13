/** Support and legal page content. See docs/COMPLIANCE.md for the legal checklist. */
export interface PageDoc {
  title: string;
  summary: string;
  updated: string;
  sections: { heading: string; body: string[] }[];
}

const UPDATED = "23 November 2026";

export const PAGES: Record<string, PageDoc> = {
  about: {
    title: "About SoftLifeMatch",
    summary: "A social app for friendship, activities, dating and something real, open to adults everywhere.",
    updated: UPDATED,
    sections: [
      {
        heading: "Why we're building this",
        body: [
          "Not every connection has to become a relationship. Not every relationship has to start with romance. Sometimes it's a friendship, a shared adventure, a conversation, a little chemistry or something that grows into something beautiful.",
          "SoftLifeMatch brings friendship, activity discovery, casual and slow dating, and serious relationships into one honest place, with clear intentions so nobody's time is wasted.",
        ],
      },
      {
        heading: "What we believe",
        body: [
          "Fun and trust aren't opposites. Engagement should come from valuable experiences, not guilt, fake urgency or pay-to-be-seen tricks. Safety and privacy are designed in from the start, not added later.",
        ],
      },
      { heading: "Where we are", body: ["We're in beta, and adults in every country are welcome to join. Some features, such as public event listings and payments, are rolling out country by country."] },
    ],
  },
  contact: {
    title: "Contact us",
    summary: "How to reach the SoftLifeMatch team.",
    updated: UPDATED,
    sections: [
      {
        heading: "Safety concerns",
        body: [
          "If you're in immediate danger, contact local emergency services first (your local emergency number).",
          "To report a person, message, community or activity, use the report option inside the app. Reports go straight to our trust & safety queue and reporters stay anonymous.",
        ],
      },
      {
        heading: "Support and general enquiries",
        body: [
          "Email support@softlifematch.example. Note: this domain is a placeholder until the public launch domain is confirmed.",
          "Press: press@softlifematch.example (placeholder domain, as above).",
        ],
      },
    ],
  },
  help: {
    title: "Help centre",
    summary: "Answers to common questions about using SoftLifeMatch.",
    updated: UPDATED,
    sections: [
      { heading: "Getting started", body: ["Create an account (18+ only), confirm your email, then complete onboarding: your intentions, connection energy, interests and a few prompts. You can change everything later in your profile."] },
      { heading: "Modes", body: ["Dating Mode and Friendship & Activity Mode are separate. Switch between them from the mode switcher. Turning a mode off hides you from discovery in that mode."] },
      { heading: "Matches and messages", body: ["When two people like each other in the same mode, it's a match and a private chat opens. You can undate or unfriend anytime; the other person isn't notified."] },
      { heading: "Activities", body: ["Browse or host activities. Hosts approve guests. Approved guests join a group chat. Use approximate areas, not exact addresses, and meet in public."] },
      { heading: "Verification", body: ["From your profile, start photo verification, copy the pose shown and upload a selfie. A moderator reviews it. The verified badge appears only after approval."] },
      { heading: "Gifts", body: ["Claim your free weekly gifts on the Gifts page and send them to your connections. Romantic gifts only work between dating matches. You can stop receiving gifts in privacy settings."] },
      { heading: "Account deletion", body: ["Settings → Delete account. Your profile, photos, messages and matches are permanently deleted straight away. This cannot be undone."] },
    ],
  },
  "community-guidelines": {
    title: "Community guidelines",
    summary: "The standards that keep SoftLifeMatch kind, honest and safe.",
    updated: UPDATED,
    sections: [
      { heading: "Be real", body: ["Use your own photos and honest details. No impersonation, fake profiles or misleading intentions. You must be 18 or older."] },
      { heading: "Be respectful", body: ["No harassment, hate speech, threats, bullying or unwanted sexual content. Respect people's modes: friendship mode is not an invitation for romantic advances."] },
      { heading: "Be safe", body: ["Never ask for or send money, gift cards, crypto or financial details. No selling, solicitation or spam. Don't share someone else's private information."] },
      { heading: "Consent matters", body: ["Accept a “no” the first time. Don't pressure anyone to reveal profiles, move off-platform, meet up, or change a relationship label."] },
      { heading: "What happens if rules are broken", body: ["Content may be removed and accounts warned, suspended or banned, depending on severity. Every moderation action is documented. Serious threats may be reported to authorities where required by law."] },
    ],
  },
  privacy: {
    title: "Privacy policy",
    summary: "What we collect, why, and the choices you have.",
    updated: UPDATED,
    sections: [
      { heading: "Who we are", body: ["SoftLifeMatch (“we”) operates the SoftLifeMatch web application. We are the data controller for the personal data described here, under the Nigeria Data Protection Act 2023 (NDPA) and, for people in other regions, the data protection laws that apply there, such as the EU and UK GDPR."] },
      {
        heading: "Data we collect",
        body: [
          "Account data: email, password (stored only as a salted hash), date of birth, optional phone number.",
          "Profile data you choose to share: name, photos, bio, gender, city, interests, intentions, prompts, Love DNA and Vibe Check answers.",
          "Approximate location: city and coordinates rounded to about 1 km, used only for distance-based recommendations. Exact location is never displayed to others.",
          "Activity data: likes, matches, messages, activities, communities, gifts, reports and safety check-ins.",
          "Technical data: hashed IP address in security logs, device and browser information for security and abuse prevention.",
        ],
      },
      {
        heading: "Why we use it (lawful bases)",
        body: [
          "To provide the service you signed up for (contract): accounts, discovery, matching, messaging, activities.",
          "To keep people safe (legitimate interests and legal obligation): moderation, fraud and spam prevention, verification, audit logs.",
          "With your consent: optional analytics, optional AI features, public sharing of your Love DNA card. You can withdraw consent anytime in settings.",
        ],
      },
      { heading: "Sensitive information", body: ["Relationship preferences and some profile details may reveal sensitive information. You choose whether to provide them and who can see them. We process them only to provide the features you use."] },
      { heading: "Sharing", body: ["We do not sell personal data. We use carefully selected processors (hosting and database, email delivery, payments, error monitoring, AI) under data processing agreements, and share data with authorities only where required by law."] },
      { heading: "AI features", body: ["Cupid AI is optional. When used, only public profile details relevant to the request are sent to the AI provider. Never your email, phone, date of birth, coordinates or private messages."] },
      { heading: "Retention", body: ["Account data is kept while your account is active. When you delete your account it is permanently deleted straight away, except records we must keep for legal or safety reasons (for example, moderation actions), which are retained for a limited period."] },
      { heading: "Your rights", body: ["Depending on where you live (for example under the NDPA, the EU or UK GDPR, or US state laws), you may request access, correction, deletion, restriction and portability, and object to certain processing, and you may complain to your local data protection authority (in Nigeria, the NDPC). Most controls are available directly in settings."] },
      { heading: "International transfers", body: ["SoftLifeMatch is used in many countries, and our providers may process data outside the country you live in. Where they do, we rely on safeguards recognised under the NDPA and, where relevant, other applicable laws."] },
      { heading: "Children", body: ["SoftLifeMatch is strictly for adults aged 18 and over. We remove accounts we believe belong to minors."] },
    ],
  },
  terms: {
    title: "Terms of service",
    summary: "The agreement between you and SoftLifeMatch.",
    updated: UPDATED,
    sections: [
      { heading: "Eligibility", body: ["You must be at least 18 years old and legally able to enter this agreement. One personal account per person."] },
      { heading: "Accepting these terms", body: ["You must accept these terms, the Community Guidelines and the Privacy Policy to create an account. If you do not accept them, you cannot use SoftLifeMatch."] },
      { heading: "Your account", body: ["Keep your login details secure, and switch on two-factor authentication in Settings so your account is harder to take over. You're responsible for activity on your account. Provide accurate information and keep it up to date."] },
      { heading: "Your content", body: ["You own the content you post. You give us a limited licence to host, display and process it to operate SoftLifeMatch. Don't post content you don't have rights to or that breaks our Community Guidelines."] },
      { heading: "Conduct", body: ["You agree to follow the Community Guidelines. We may remove content and suspend or terminate accounts that break them."] },
      { heading: "Meeting people", body: ["SoftLifeMatch does not run criminal background checks. Verification confirms a photo match only. Use the safety guidance and meet in public places. You are responsible for your interactions."] },
      { heading: "Virtual gifts and payments", body: ["Free gifts have no monetary value and can't be exchanged for money. Paid features, when available, are processed by our payment provider, priced clearly before purchase and subject to the refund terms shown at checkout."] },
      { heading: "Disclaimers and liability", body: ["The service is provided “as is”. Compatibility insights are not scientific predictions. To the extent permitted by law, our liability is limited."] },
      { heading: "Changes to these terms", body: ["These terms of service may be changed or modified at any time, without prior notice to users. Every change will be clearly stated and written on this page, with the date it was updated.", "It is the duty of every user to stay up to date with the terms of service by checking this page regularly. By continuing to use SoftLifeMatch after a change, you accept the updated terms. For significant changes we will also try to tell you in the app or by email, but this does not remove your duty to keep yourself informed."] },
      { heading: "Governing law and where you live", body: ["SoftLifeMatch is open to adults in every country. These terms are governed by the laws of the Federal Republic of Nigeria, where SoftLifeMatch is operated, without regard to conflict-of-law rules.", "If you live in another country, you also keep any mandatory consumer-protection and data-protection rights you have under the laws of that country, and nothing in these terms takes those rights away. Disputes will first be handled by contacting us; where a court is needed, it will be the courts of Nigeria, unless the law where you live gives you the right to use your local courts."] },
    ],
  },
  safety: {
    title: "Safety centre",
    summary: "Tools and tips for meeting people safely, online and offline.",
    updated: UPDATED,
    sections: [
      { heading: "In an emergency", body: ["Contact your local emergency services first (for example 112, 911 or 999, depending on where you are). Then report the person in SoftLifeMatch so our team can act."] },
      { heading: "Online", body: ["Keep conversations in SoftLifeMatch until you trust someone. Be cautious of anyone who avoids video calls or asks to move to another app quickly. We flag common scam phrases with a safety tip."] },
      { heading: "Meeting in person", body: ["Meet in busy public places. Tell a friend your plans, or schedule a safety check-in in SoftLifeMatch: if you don't confirm you're safe, we'll nudge you and (if you added one) email your trusted contact. Stay in control of your drink and belongings."] },
      { heading: "Activities", body: ["Hosts approve every guest and listings show approximate areas only. Agree on a public meeting point in the group chat. You can leave an activity at any time."] },
      { heading: "Blocking and reporting", body: ["Blocking immediately ends a match, closes the chat and hides you from that person. Reports are anonymous to the person reported and reviewed by our trust & safety team."] },
    ],
  },
  cookies: {
    title: "Cookie policy",
    summary: "The small files we use and why.",
    updated: UPDATED,
    sections: [
      { heading: "Strictly necessary", body: ["slm_cookie_choice (and slm-theme): remember your cookie choice and your light or dark theme on this device. slm_session: keeps you signed in securely (httpOnly, 30 days). When Supabase Auth is enabled, Supabase's session cookies serve the same purpose. These cookies are required for the service to work."] },
      { heading: "Analytics (optional)", body: ["Product analytics are off by default and only enabled if you consent in privacy settings. We never send your name, email or messages to analytics providers."] },
      { heading: "Managing cookies", body: ["You can clear cookies in your browser settings. Clearing the session cookie signs you out."] },
    ],
  },
  careers: {
    title: "Careers",
    summary: "Help build a kinder way to meet people.",
    updated: UPDATED,
    sections: [
      { heading: "Open roles", body: ["We're not hiring right now. When we are, roles will be listed here first."] },
      { heading: "How we work", body: ["Small team, high standards, user safety first, and a product people genuinely enjoy."] },
    ],
  },
  press: {
    title: "Press kit",
    summary: "Brand basics for journalists and partners.",
    updated: UPDATED,
    sections: [
      { heading: "In one line", body: ["SoftLifeMatch is a social app for friendship, activities, dating and something real. Your people. Your pace. Your story."] },
      { heading: "Brand colours", body: ["Deep burgundy #4A0D1C · Rich wine #751C32 · Warm cream #F8EBDD · Warm off-white #FFF9F0 · Champagne gold #E8B866 · Soft blush #F8E9E9 · Muted rose #C77C82 · Muted sage #A9BBA5"] },
      { heading: "Typography", body: ["Headings: Plus Jakarta Sans. Body: DM Sans."] },
      { heading: "Facts", body: ["Currently in beta and open to adults everywhere. We don't publish user numbers until they're independently verifiable."] },
    ],
  },
};
