const INBOX = "https://formsubmit.co/ajax/ijogasadiq11@gmail.com";

export async function sendNotice(input: {
  name: string;
  email: string;
  subject: string;
  message: string;
  autoresponse: string;
}) {
  let lastError = "Email notice could not be sent.";
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetch(INBOX, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          name: input.name,
          email: input.email,
          message: input.message,
          _subject: input.subject,
          _template: "table",
          _captcha: "false",
          _replyto: input.email,
          _autoresponse: input.autoresponse,
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (response.ok) return;
      lastError = `Email notice could not be sent (${response.status}).`;
    } catch (error) {
      lastError = error instanceof Error ? error.message : lastError;
    }
  }
  throw new Error(lastError);
}
