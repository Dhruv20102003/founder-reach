import { resolveMx } from "node:dns/promises";

export type MxCheckOutcome = "ok" | "no_mx" | "check_failed";

export interface DomainVerificationResult {
  domain: string;
  mxStatus: MxCheckOutcome;
  mxHosts: string[];
  error?: string;
}

export interface EmailVerifier {
  verifyDomain(domain: string): Promise<DomainVerificationResult>;
}

const NO_MX_CODES = new Set(["ENODATA", "ENOTFOUND", "NXDOMAIN"]);

export class DnsMxEmailVerifier implements EmailVerifier {
  private readonly timeoutMs: number;
  private readonly resolveFn: (domain: string) => Promise<Array<{ exchange: string; priority: number }>>;

  constructor(
    timeoutMs = 5000,
    resolveFn: (domain: string) => Promise<Array<{ exchange: string; priority: number }>> = resolveMx
  ) {
    this.timeoutMs = timeoutMs;
    this.resolveFn = resolveFn;
  }

  async verifyDomain(domain: string): Promise<DomainVerificationResult> {
    const cleanDomain = domain.trim().toLowerCase();
    if (!cleanDomain) {
      return {
        domain: cleanDomain,
        mxStatus: "check_failed",
        mxHosts: [],
        error: "Empty domain",
      };
    }

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const records = await this.withTimeout(this.resolveFn(cleanDomain));
        const mxHosts = records
          .map((r) => r.exchange)
          .filter((host) => Boolean(host && host.trim()));

        if (mxHosts.length > 0) {
          return {
            domain: cleanDomain,
            mxStatus: "ok",
            mxHosts,
          };
        }
        return {
          domain: cleanDomain,
          mxStatus: "no_mx",
          mxHosts: [],
        };
      } catch (err) {
        const code =
          typeof err === "object" && err !== null && "code" in err
            ? String((err as { code?: unknown }).code)
            : "";

        if (NO_MX_CODES.has(code)) {
          return {
            domain: cleanDomain,
            mxStatus: "no_mx",
            mxHosts: [],
          };
        }

        const isLastAttempt = attempt === 1;
        if (isLastAttempt) {
          const message = err instanceof Error ? err.message : "DNS lookup failed";
          return {
            domain: cleanDomain,
            mxStatus: "check_failed",
            mxHosts: [],
            error: message,
          };
        }
      }
    }

    return {
      domain: cleanDomain,
      mxStatus: "check_failed",
      mxHosts: [],
      error: "DNS lookup failed",
    };
  }

  private withTimeout<T>(promise: Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        const err = new Error(`DNS MX lookup timed out after ${this.timeoutMs}ms`);
        (err as Error & { code?: string }).code = "ETIMEOUT";
        reject(err);
      }, this.timeoutMs);

      promise.then(
        (value) => {
          clearTimeout(timer);
          resolve(value);
        },
        (err) => {
          clearTimeout(timer);
          reject(err);
        }
      );
    });
  }
}
