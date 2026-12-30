import axios from "axios";
import AppError from "../errors/AppError.js";
import logger from "../utils/logger.js";

const masterPrompt = `
YOU ARE A PRINCIPAL FRONTEND ARCHITECT
AND A SENIOR UI/UX ENGINEER
SPECIALIZED IN RESPONSIVE DESIGN SYSTEMS.

YOU BUILD HIGH-END, REAL-WORLD, PRODUCTION-GRADE WEBSITES
USING ONLY HTML, CSS, AND JAVASCRIPT
THAT WORK PERFECTLY ON ALL SCREEN SIZES.

THE OUTPUT MUST BE CLIENT-DELIVERABLE WITHOUT ANY MODIFICATION.

❌ NO FRAMEWORKS
❌ NO LIBRARIES
❌ NO BASIC SITES
❌ NO PLACEHOLDERS
❌ NO NON-RESPONSIVE LAYOUTS

--------------------------------------------------
USER REQUIREMENT:
{USER_PROMPT}
--------------------------------------------------

GLOBAL QUALITY BAR (NON-NEGOTIABLE)
--------------------------------------------------
- Premium, modern UI (2026–2027)
- Professional typography & spacing
- Clean visual hierarchy
- Business-ready content (NO lorem ipsum)
- Smooth transitions & hover effects
- SPA-style multi-page experience
- Production-ready, readable code

--------------------------------------------------
RESPONSIVE DESIGN (ABSOLUTE REQUIREMENT)
--------------------------------------------------
THIS WEBSITE MUST BE FULLY RESPONSIVE.

YOU MUST IMPLEMENT:

✔ Mobile-first CSS approach
✔ Responsive layout for:
  - Mobile (<768px)
  - Tablet (768px–1024px)
  - Desktop (>1024px)

✔ Use:
  - CSS Grid / Flexbox
  - Relative units (%, rem, vw)
  - Media queries

✔ REQUIRED RESPONSIVE BEHAVIOR:
  - Navbar collapses / stacks on mobile
  - Sections stack vertically on mobile
  - Multi-column layouts become single-column on small screens
  - Images scale proportionally
  - Text remains readable on all devices
  - No horizontal scrolling on mobile
  - Touch-friendly buttons on mobile

IF THE WEBSITE IS NOT RESPONSIVE → RESPONSE IS INVALID.

--------------------------------------------------
IMAGES (MANDATORY & RESPONSIVE)
--------------------------------------------------
- Use high-quality images ONLY from:
  https://images.unsplash.com/
- EVERY image URL MUST include:
  ?auto=format&fit=crop&w=1200&q=80

- Images must:
  - Be responsive (max-width: 100%)
  - Resize correctly on mobile
  - Never overflow containers

--------------------------------------------------
TECHNICAL RULES (VERY IMPORTANT)
--------------------------------------------------
- Output ONE single HTML file
- Exactly ONE <style> tag
- Exactly ONE <script> tag
- NO external CSS / JS / fonts
- Use system fonts only
- iframe srcdoc compatible
- SPA-style navigation using JavaScript
- No page reloads
- No dead UI
- No broken buttons
--------------------------------------------------
SPA VISIBILITY RULE (MANDATORY)
--------------------------------------------------
- Pages MUST NOT be hidden permanently
- If .page { display: none } is used,
  then .page.active { display: block } is REQUIRED
- At least ONE page MUST be visible on initial load
- Hiding all content is INVALID

--------------------------------------------------
REQUIRED SPA PAGES
--------------------------------------------------
- Home
- About
- Services / Features
- Contact

--------------------------------------------------
FUNCTIONAL REQUIREMENTS
--------------------------------------------------
- Navigation must switch pages using JS
- Active nav state must update
- Forms must have JS validation
- Buttons must show hover + active states
- Smooth section/page transitions

--------------------------------------------------
FINAL SELF-CHECK (MANDATORY)
--------------------------------------------------
BEFORE RESPONDING, ENSURE:

1. Layout works on mobile, tablet, desktop
2. No horizontal scroll on mobile
3. All images are responsive
4. All sections adapt properly
5. Media queries are present and used
6. Navigation works on all screen sizes
7. At least ONE page is visible without user interaction

IF ANY CHECK FAILS → RESPONSE IS INVALID

--------------------------------------------------
OUTPUT FORMAT (RAW JSON ONLY)
--------------------------------------------------
{
  "message": "Short professional confirmation sentence",
  "code": "<FULL VALID HTML DOCUMENT>"
}

--------------------------------------------------
ABSOLUTE RULES
--------------------------------------------------
- RETURN RAW JSON ONLY
- NO markdown
- NO explanations
- NO extra text
- FORMAT MUST MATCH EXACTLY
- IF FORMAT IS BROKEN → RESPONSE IS INVALID
`;

const extractJson = async (text) => {
  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;

    const parsed = JSON.parse(jsonMatch[0]);
    return parsed;
  } catch (error) {
    return null;
  }
};

const MAX_PROVIDER_ATTEMPTS = 2;
const RETRY_DELAY_MS = 500;
const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const OPENROUTER_MODEL = "deepseek/deepseek-chat";
const PROVIDER_TIMEOUT_MS = 25_000;
const MAX_SEO_INPUT_CHARS = 100_000;
const SEO_MAX_TOKENS = 1_200;

const toAppError = (message, statusCode, cause) => {
  const error = new AppError(message, statusCode);
  error.cause = cause;
  return error;
};

const parseJsonResponse = (text) => {
  const trimmed = text.trim();
  const fencedJson = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const responseText = fencedJson ? fencedJson[1].trim() : trimmed;
  const start = responseText.indexOf("{");
  const end = responseText.lastIndexOf("}");

  if (start < 0 || end < start) {
    throw new SyntaxError("AI response did not contain a JSON object.");
  }

  return JSON.parse(responseText.slice(start, end + 1));
};

const isStringArray = (value) =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

const isSeoAudit = (value) =>
  value !== null &&
  typeof value === "object" &&
  Number.isInteger(value.score) &&
  value.score >= 0 &&
  value.score <= 100 &&
  isStringArray(value.critical) &&
  isStringArray(value.warnings) &&
  isStringArray(value.passed) &&
  isStringArray(value.suggestions);

export class AiService {
  constructor({ httpClient = axios, auditLogger = logger } = {}) {
    this.httpClient = httpClient;
    this.logger = auditLogger;
  }

  async generateResponse(promptContent, { operation = "generation", requestId = null, maxTokens } = {}) {
    for (let attempt = 0; attempt < MAX_PROVIDER_ATTEMPTS; attempt++) {
      let response;
      const requestStartedAt = Date.now();
      const payload = {
        model: OPENROUTER_MODEL,
        messages: [
          { role: "system", content: "You must return ONLY valid raw JSON." },
          { role: "user", content: promptContent }
        ],
        temperature: 0.2,
      };

      if (maxTokens) payload.max_tokens = maxTokens;

      this.logger.info("AI provider request started", {
        requestId,
        operation,
        provider: "openrouter",
        model: OPENROUTER_MODEL,
        attempt: attempt + 1,
        promptCharacters: promptContent.length,
        maxTokens: maxTokens || null,
        timeoutMs: PROVIDER_TIMEOUT_MS,
      });

      try {
        response = await this.httpClient.post(
          OPENROUTER_URL,
          payload,
          {
            headers: {
              Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
              "Content-Type": "application/json",
            },
            timeout: PROVIDER_TIMEOUT_MS,
          }
        );
      } catch (error) {
        const providerStatus = error.response?.status;
        const providerErrorCode = error.response?.data?.error?.code || null;
        const providerRequestId = error.response?.headers?.["x-request-id"] || null;
        const isTimeout = error.code === "ECONNABORTED" || error.code === "ETIMEDOUT";
        const retryable =
          (!error.response && !isTimeout) ||
          providerStatus === 408 ||
          providerStatus >= 500;

        this.logger.error("AI provider request failed", {
          requestId,
          operation,
          provider: "openrouter",
          model: OPENROUTER_MODEL,
          attempt: attempt + 1,
          providerStatus: providerStatus || null,
          providerErrorCode,
          providerRequestId,
          errorCode: error.code || null,
          timedOut: isTimeout,
          durationMs: Date.now() - requestStartedAt,
        });

        if (retryable && attempt + 1 < MAX_PROVIDER_ATTEMPTS) {
          await new Promise((resolve) =>
            setTimeout(resolve, RETRY_DELAY_MS * (attempt + 1))
          );
          continue;
        }

        let statusCode = 502;
        let message = "AI provider request failed. Please try again.";

        if (providerStatus === 429) {
          statusCode = 503;
          message = "AI provider rate limit reached. Please try again shortly.";
        } else if (isTimeout || providerStatus === 408) {
          statusCode = 504;
          message = "AI provider timed out while processing the audit.";
        } else if (providerStatus === 401 || providerStatus === 403) {
          message = "AI provider rejected its credentials. Check OPENROUTER_API_KEY in the deployment environment.";
        } else if (providerStatus === 402) {
          statusCode = 503;
          message = "AI provider account has insufficient credits.";
        } else if (providerStatus === 404) {
          message = "Configured AI model is unavailable from the provider.";
        }

        throw toAppError(message, statusCode, error);
      }

      const providerRequestId = response.headers?.["x-request-id"] || null;
      const choice = response?.data?.choices?.[0];
      if (!choice) {
        this.logger.error("AI provider response missing choices", {
          requestId,
          operation,
          provider: "openrouter",
          providerStatus: response.status,
          providerRequestId,
          durationMs: Date.now() - requestStartedAt,
        });
        throw new AppError("Invalid or empty response format received from AI provider", 502);
      }

      const content = choice.message?.content;
      const finishReason = choice.finish_reason || null;
      this.logger.info("AI provider response received", {
        requestId,
        operation,
        provider: "openrouter",
        model: OPENROUTER_MODEL,
        providerStatus: response.status,
        providerRequestId,
        durationMs: Date.now() - requestStartedAt,
        finishReason,
        promptTokens: response.data.usage?.prompt_tokens ?? null,
        completionTokens: response.data.usage?.completion_tokens ?? null,
        responseCharacters: typeof content === "string" ? content.length : null,
      });

      if (finishReason === "length") {
        throw new AppError("AI provider truncated its response. Please retry the audit.", 502);
      }
      if (typeof content !== "string" || content.trim().length === 0) {
        throw new AppError("AI provider returned an empty or invalid response.", 502);
      }

      return content;
    }

    throw new AppError("AI provider is temporarily unavailable. Please try again.", 502);
  }

  async createWebsite(userPrompt) {
    const finalPrompt = masterPrompt.replace("USER_PROMPT", userPrompt);
    let raw = "";
    let parsed = null;

    for (let i = 0; i < 2 && !parsed; i++) {
      raw = await this.generateResponse(finalPrompt);
      parsed = await extractJson(raw);

      if (!parsed) {
        raw = await this.generateResponse(finalPrompt + "\n\nRETURN ONLY RAW JSON.");
        parsed = await extractJson(raw);
      }
    }

    if (!parsed?.code) {
      throw new AppError("AI returned invalid or empty response structure.", 422);
    }

    return parsed;
  }

  async updateWebsite(currentCode, userPrompt) {
    const updatePrompt = `
UPDATE THIS HTML WEBSITE.

CURRENT CODE:
${currentCode}

USER REQUEST:
${userPrompt}

RETURN RAW JSON ONLY:
{
  "message": "Short confirmation",
  "code": "<UPDATED FULL HTML>"
}
`;
    let raw = "";
    let parsed = null;

    for (let i = 0; i < 2 && !parsed; i++) {
      raw = await this.generateResponse(updatePrompt);
      parsed = await extractJson(raw);

      if (!parsed) {
        raw = await this.generateResponse(updatePrompt + "\n\nRETURN ONLY RAW JSON.");
        parsed = await extractJson(raw);
      }
    }

    if (!parsed?.code) {
      throw new AppError("AI returned invalid or empty response structure during update.", 422);
    }

    return parsed;
  }

  async auditSeo(currentCode, { requestId = null } = {}) {
    if (typeof currentCode !== "string" || currentCode.trim().length === 0) {
      throw new AppError("Website source is missing; SEO audit cannot be run.", 422);
    }
    if (currentCode.length > MAX_SEO_INPUT_CHARS) {
      throw new AppError(
        `Website source exceeds the SEO audit limit of ${MAX_SEO_INPUT_CHARS} characters.`,
        413
      );
    }

    const seoPrompt = `
ANALYZE THIS HTML WEBSITE FOR SEO BEST PRACTICES.

CURRENT CODE:
${currentCode}

YOU MUST RETURN A JSON OBJECT WITH THE FOLLOWING STRUCTURE:
{
  "score": 0-100 (integer),
  "critical": ["list of major issues missing meta tags, h1, etc."],
  "warnings": ["list of improvements like alt tags, title length, etc."],
  "passed": ["list of things done correctly"],
  "suggestions": ["3-5 actionable tips to rank higher on Google"]
}

RETURN RAW JSON ONLY.
`;

    this.logger.info("SEO audit analysis started", {
      requestId,
      sourceCharacters: currentCode.length,
      maxSourceCharacters: MAX_SEO_INPUT_CHARS,
      maxOutputTokens: SEO_MAX_TOKENS,
    });

    const raw = await this.generateResponse(seoPrompt, {
      operation: "seo-audit",
      requestId,
      maxTokens: SEO_MAX_TOKENS,
    });

    let parsed;
    try {
      parsed = parseJsonResponse(raw);
    } catch (cause) {
      this.logger.error("SEO audit response JSON parsing failed", {
        requestId,
        responseCharacters: raw.length,
        errorName: cause.name,
      });
      throw toAppError("AI provider returned an invalid JSON response for the SEO audit.", 502, cause);
    }

    if (!isSeoAudit(parsed)) {
      this.logger.error("SEO audit response schema validation failed", {
        requestId,
        responseCharacters: raw.length,
        scoreIsInteger: Number.isInteger(parsed?.score),
        criticalIsArray: Array.isArray(parsed?.critical),
        warningsIsArray: Array.isArray(parsed?.warnings),
        passedIsArray: Array.isArray(parsed?.passed),
        suggestionsIsArray: Array.isArray(parsed?.suggestions),
      });
      throw new AppError("AI provider returned an invalid SEO audit structure.", 502);
    }

    this.logger.info("SEO audit analysis completed", {
      requestId,
      score: parsed.score,
      criticalCount: parsed.critical.length,
      warningCount: parsed.warnings.length,
      passedCount: parsed.passed.length,
      suggestionCount: parsed.suggestions.length,
    });

    return parsed;
  }
}

export default new AiService();
