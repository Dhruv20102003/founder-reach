import nodemailer from "nodemailer";
import { getMailConfig, type MailEnv } from "@/platform/config/env";
import { ValidationError } from "@/platform/errors";
import { logger } from "@/platform/logging/logger";

export interface SendTestEmailInput {
  subject: string;
  bodyText: string;
  intendedFounderName: string;
  intendedCompanyName: string;
}

export interface SendTestEmailResult {
  messageId: string;
  sentAt: string;
  isTest: true;
}

export interface MailProvider {
  readonly id: string;
  sendTestEmail(input: SendTestEmailInput): Promise<SendTestEmailResult>;
}

export function validateSafeSubject(subject: string): string {
  if (/[\r\n]/.test(subject)) {
    throw new ValidationError("Email subject cannot contain newlines.");
  }
  const trimmed = subject.trim();
  if (!trimmed) {
    throw new ValidationError("Email subject is required.");
  }
  if (trimmed.length > 200) {
    throw new ValidationError("Email subject must be 200 characters or fewer.");
  }
  return trimmed;
}

export function formatTestEmailEnvelope(
  allowListedRecipient: string,
  input: SendTestEmailInput
): {
  to: string;
  subject: string;
  text: string;
} {
  const safeSubject = validateSafeSubject(input.subject);
  const testSubject = safeSubject.startsWith("[TEST]")
    ? safeSubject
    : `[TEST] ${safeSubject}`;

  const testBanner = [
    "[TEST SEND — Founder Reach]",
    `Intended founder (NOT emailed): ${input.intendedFounderName} (${input.intendedCompanyName})`,
    "This is a test copy sent strictly to your allow-listed inbox.",
    "---",
    "",
  ].join("\n");

  return {
    to: allowListedRecipient,
    subject: testSubject,
    text: `${testBanner}${input.bodyText.trim()}`,
  };
}

export class NodemailerGmailProvider implements MailProvider {
  readonly id = "gmail_smtp";
  private readonly config: MailEnv;

  constructor(config: MailEnv = getMailConfig()) {
    this.config = config;
  }

  async sendTestEmail(
    input: SendTestEmailInput
  ): Promise<SendTestEmailResult> {
    const envelope = formatTestEmailEnvelope(
      this.config.TEST_RECIPIENT_EMAIL,
      input
    );

    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      connectionTimeout: 15_000,
      greetingTimeout: 15_000,
      socketTimeout: 15_000,
      auth: {
        user: this.config.GMAIL_SMTP_USER,
        pass: this.config.GMAIL_SMTP_APP_PASSWORD,
      },
    });

    const info = await transporter.sendMail({
      from: this.config.GMAIL_SMTP_USER,
      to: envelope.to,
      // Explicitly omit cc and bcc so only TEST_RECIPIENT_EMAIL ever receives mail.
      subject: envelope.subject,
      text: envelope.text,
    });

    logger.info("Test email dispatched via Gmail SMTP", {
      intendedCompanyName: input.intendedCompanyName,
    });

    return {
      messageId: info.messageId || "sent",
      sentAt: new Date().toISOString(),
      isTest: true,
    };
  }
}

export class MockMailProvider implements MailProvider {
  readonly id = "mock";
  private readonly allowListedRecipient: string;

  constructor(allowListedRecipient = "mock-test@example.com") {
    this.allowListedRecipient = allowListedRecipient;
  }

  async sendTestEmail(
    input: SendTestEmailInput
  ): Promise<SendTestEmailResult> {
    formatTestEmailEnvelope(this.allowListedRecipient, input);
    logger.info("Mock test email recorded", {
      intendedCompanyName: input.intendedCompanyName,
    });
    return {
      messageId: `mock-${Date.now()}`,
      sentAt: new Date().toISOString(),
      isTest: true,
    };
  }
}

export function createMailProvider(): MailProvider {
  if (
    process.env.MAIL_PROVIDER === "mock" &&
    process.env.NODE_ENV !== "production"
  ) {
    return new MockMailProvider(
      process.env.TEST_RECIPIENT_EMAIL || "mock-test@example.com"
    );
  }
  return new NodemailerGmailProvider();
}
